import "server-only";
import { adminClient } from "../supabase/admin.ts";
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
  const db = adminClient();
  const { data: order } = await db
    .from("orders")
    .select("id, status, amount_xof, product_id, creator_id, buyer_email, buyer_name, bump_included, discount_id, products(title, type)")
    .eq("reference", reference)
    .single();
  if (!order) return "unknown";
  if (order.status === "paid") return "already";
  if (paid.amountXof < order.amount_xof) {
    console.error(`[fulfill] montant reçu ${paid.amountXof} < attendu ${order.amount_xof} pour ${reference}`);
    return "mismatch";
  }

  const { data: creator } = await db.from("profiles").select("commission_bps").eq("id", order.creator_id).single();
  const split = computeSplit(order.amount_xof, creator?.commission_bps ?? 700);

  // Le filtre sur le statut rend la mise à jour atomique : un seul appel gagne.
  const { data: updated } = await db
    .from("orders")
    .update({ status: "paid", paid_at: new Date().toISOString(), channel: paid.channel, commission_xof: split.platform })
    .eq("id", order.id)
    .neq("status", "paid")
    .select("id");
  if (!updated?.length) return "already";

  await db.from("access_grants").upsert(
    { order_id: order.id, product_id: order.product_id, buyer_email: order.buyer_email, includes_bump: order.bump_included },
    { onConflict: "order_id" },
  );
  if (order.discount_id) await db.from("discounts").update({ used_at: new Date().toISOString() }).eq("id", order.discount_id);

  const product = (Array.isArray(order.products) ? order.products[0] : order.products) as { title: string; type: string } | null;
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
