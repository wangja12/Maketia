import "server-only";
import { one, q } from "../db/index.ts";
import { computeSplit, formatXof } from "../core/money.ts";
import { saleAlert } from "../core/alerts.ts";
import { siteUrl } from "../env.ts";
import { sendMail } from "./email.ts";
import { notifyCreator } from "./notify.ts";
import { channelLabel } from "./paystack.ts";

/**
 * Passe une commande à « payée » et livre l'accès. Idempotent : un webhook reçu deux fois ne livre qu'une fois.
 * À n'appeler qu'après avoir vérifié le paiement auprès de Paystack (montant et devise compris).
 */
export async function fulfillOrder(reference: string, paid: { amountXof: number; channel: string | null }): Promise<"done" | "already" | "mismatch" | "unknown"> {
  const order = await one<{
    id: string;
    status: string;
    amount_xof: number;
    product_id: string;
    creator_id: string;
    buyer_email: string;
    buyer_name: string | null;
    bump_included: boolean;
    discount_id: string | null;
    title: string;
    type: string;
    commission_bps: number;
  }>`
    select o.id, o.status, o.amount_xof, o.product_id, o.creator_id, o.buyer_email, o.buyer_name, o.bump_included, o.discount_id,
           p.title, p.type, c.commission_bps
    from orders o
    join products p on p.id = o.product_id
    join profiles c on c.id = o.creator_id
    where o.reference = ${reference}`;
  if (!order) return "unknown";
  if (order.status === "paid") return "already";
  if (paid.amountXof < order.amount_xof) {
    console.error(`[fulfill] montant reçu ${paid.amountXof} < attendu ${order.amount_xof} pour ${reference}`);
    return "mismatch";
  }

  const split = computeSplit(order.amount_xof, order.commission_bps ?? 700);

  // Le filtre sur le statut rend la mise à jour atomique : un seul appel gagne.
  const updated = await q`
    update orders set status = 'paid', paid_at = now(), channel = ${paid.channel}, commission_xof = ${split.platform}
    where id = ${order.id} and status <> 'paid'
    returning id`;
  if (!updated.length) return "already";

  await q`
    insert into access_grants (order_id, product_id, buyer_email, includes_bump)
    values (${order.id}, ${order.product_id}, ${order.buyer_email}, ${order.bump_included})
    on conflict (order_id) do nothing`;
  if (order.discount_id) await q`update discounts set used_at = now() where id = ${order.discount_id}`;

  const product = { title: order.title, type: order.type };
  const title = product?.title ?? "ton achat";
  const accessUrl = `${siteUrl()}/merci/${reference}`;
  const courseLine =
    product?.type === "course"
      ? `\n\nPour revenir à la formation plus tard, va sur ${siteUrl()}/mes-achats et connecte-toi avec cette adresse e-mail.`
      : "";

  await Promise.allSettled([
    sendMail({
      to: order.buyer_email,
      subject: `Ton accès : ${title}`,
      text: `Bonjour${order.buyer_name ? " " + order.buyer_name : ""},\n\nMerci pour ton achat de « ${title} » (${formatXof(order.amount_xof)}).\n\nTon accès est ici : ${accessUrl}${courseLine}\n\nGarde cet e-mail : le lien te permet de récupérer ton accès à tout moment.`,
    }),
    notifyCreator(
      order.creator_id,
      "sale",
      `Nouvelle vente : ${title}`,
      saleAlert({ productTitle: title, amount: order.amount_xof, bump: order.bump_included, channel: channelLabel(paid.channel) }),
    ),
  ]);
  return "done";
}
