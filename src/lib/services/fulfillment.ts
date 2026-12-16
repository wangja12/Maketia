import "server-only";
import { one, q } from "../db/index.ts";
import { collectionFee, computeSplit, formatXof } from "../core/money.ts";
import { saleAlert } from "../core/alerts.ts";
import { siteUrl } from "../env.ts";
import { sendMail } from "./email.ts";
import { notifyCreator } from "./notify.ts";
import { queueFollowUp } from "./wa-followup.ts";
import { channelLabel } from "./paystack.ts";
import { recordCommissions } from "./affiliation.ts";
import { sendServerConversions } from "./ads.ts";
import { advanceJob, startCreation } from "./creation.ts";
import { fillTags } from "../core/selling.ts";
import { receiptUrl } from "./receipts.ts";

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
    kind: string;
    delivers_access: boolean;
    buyer_phone: string | null;
    upsell_title: string | null;
    parent_reference: string | null;
    after_purchase: string | null;
    answers: Record<string, string> | null;
    payment_mode: string;
    discount_reserved: boolean;
  }>`
    select o.id, o.status, o.amount_xof, o.payment_mode, o.discount_reserved, o.product_id, o.creator_id, o.buyer_email, o.buyer_name, o.bump_included, o.discount_id,
           p.title, p.type, c.commission_bps, o.kind, o.delivers_access, o.buyer_phone,
           pp.upsell_title, po.reference as parent_reference, p.after_purchase, o.answers
    from orders o
    join products p on p.id = o.product_id
    join profiles c on c.id = o.creator_id
    left join orders po on po.id = o.parent_order_id
    left join products pp on pp.id = po.product_id
    where o.reference = ${reference}`;
  if (!order) return "unknown";
  if (order.status === "paid") return "already";
  if (paid.amountXof < order.amount_xof) {
    console.error(`[fulfill] montant reçu ${paid.amountXof} < attendu ${order.amount_xof} pour ${reference}`);
    return "mismatch";
  }

  // Commission de 10 % : Maketia paie les frais du moyen de paiement dessus, le créateur garde 90 % du prix.
  // PAYMENT_FEES_PAID_BY=creator remet les frais à la charge du créateur (estimation 1 % + 100 FCFA, réglable).
  const fee = order.payment_mode === "platform" && process.env.PAYMENT_FEES_PAID_BY === "creator"
    ? collectionFee(order.amount_xof, Number(process.env.PAYMENT_FEE_BPS ?? 100), Number(process.env.PAYMENT_FEE_FIXED_XOF ?? 100))
    : 0;
  const split = computeSplit(order.amount_xof, order.commission_bps ?? 1000, fee);

  // Le filtre sur le statut rend la mise à jour atomique : un seul appel gagne.
  const updated = await q`
    update orders set status = 'paid', paid_at = now(), channel = ${paid.channel}, commission_xof = ${split.platform}, payment_fee_xof = ${split.fee}
    where id = ${order.id} and status <> 'paid'
    returning id`;
  if (!updated.length) return "already";

  // Commissions (affilié, ou créateur qui a amené l'acheteur vers une offre Maketia). Une erreur ici ne bloque pas la livraison.
  try {
    await recordCommissions(order.id);
  } catch (e) {
    console.error(`[fulfill] commissions ${reference}`, e);
  }
  // Achat envoyé aux régies publicitaires (seulement si l'acheteur a accepté le bandeau).
  try {
    await sendServerConversions(order.id);
  } catch (e) {
    console.error(`[fulfill] régies ${reference}`, e);
  }

  if (order.delivers_access) {
    await q`
      insert into access_grants (order_id, product_id, buyer_email, includes_bump)
      values (${order.id}, ${order.product_id}, ${order.buyer_email}, ${order.bump_included})
      on conflict do nothing`;
    // Pack : un accès pour chaque produit inclus.
    await q`
      insert into access_grants (order_id, product_id, buyer_email)
      select ${order.id}, b.item_id, ${order.buyer_email}
      from bundle_items b join products p on p.id = b.item_id
      where b.bundle_id = ${order.product_id} and p.creator_id = ${order.creator_id}
      on conflict do nothing`;
  }
  // Produit fait sur commande : la création démarre tout de suite, avec la clé IA du créateur.
  try {
    const jobId = await startCreation(order.id);
    if (jobId) {
      const { after } = await import("next/server");
      try {
        after(() => advanceJob(jobId, 50_000));
      } catch {
        // Appelé hors d'une requête (tâche planifiée) : la tâche planifiée des créations prendra le relais.
      }
    }
  } catch (e) {
    console.error(`[fulfill] création ${reference}`, e);
  }
  // Code déjà compté au début du paiement ; compté ici seulement si sa place avait été rendue (paiement arrivé en retard).
  if (order.discount_id && !order.discount_reserved) {
    await q`update discounts set uses = uses + 1, used_at = case when kind = 'recovery' then now() else used_at end where id = ${order.discount_id}`;
  }

  // Offre après paiement livrée par le créateur lui-même : on lui transmet les coordonnées de l'acheteur.
  if (order.kind === "upsell" && !order.delivers_access) {
    const offer = order.upsell_title ?? "ton offre";
    const contact = [order.buyer_name, order.buyer_email, order.buyer_phone].filter(Boolean).join(" · ");
    await Promise.allSettled([
      sendMail({
        to: order.buyer_email,
        subject: `C'est payé : ${offer}`,
        text: `Bonjour${order.buyer_name ? " " + order.buyer_name : ""},\n\nTon paiement pour « ${offer} » (${formatXof(order.amount_xof)}) est bien reçu. Le créateur va te contacter à cette adresse pour la suite.\n\nTon reçu : ${siteUrl()}/merci/${reference}`,
      }),
      notifyCreator(
        order.creator_id,
        "sale",
        `Offre après achat vendue : ${offer}`,
        `${saleAlert({ productTitle: offer, amount: order.amount_xof, bump: false, channel: channelLabel(paid.channel) })}\nÀ contacter pour livrer : ${contact}`,
      ),
    ]);
    return "done";
  }

  const product = { title: order.title, type: order.type };
  const title = product?.title ?? "ton achat";
  const accessUrl = `${siteUrl()}/merci/${reference}`;
  // Message du créateur après achat (balises remplacées), dans l'e-mail comme sur la page d'accès.
  const instructions = order.after_purchase
    ? `\n\nUn mot du créateur :\n${fillTags(order.after_purchase, { name: order.buyer_name, product: title, email: order.buyer_email, link: accessUrl })}`
    : "";
  const answerLines = order.answers ? "\n" + Object.entries(order.answers).map(([k, v]) => `${k} : ${v}`).join("\n") : "";
  const courseLine =
    product?.type === "course"
      ? `\n\nPour revenir à la formation plus tard, va sur ${siteUrl()}/mes-achats et connecte-toi avec cette adresse e-mail.`
      : "";

  const receipt = await receiptUrl(order.id).catch(() => null);
  const receiptLine = receipt ? `\n\nTon reçu vérifié : ${receipt}` : "";
  await Promise.allSettled([
    sendMail({
      to: order.buyer_email,
      subject: `Ton accès : ${title}`,
      text: `Bonjour${order.buyer_name ? " " + order.buyer_name : ""},\n\nMerci pour ton achat de « ${title} » (${formatXof(order.amount_xof)}).\n\nTon accès est ici : ${accessUrl}${courseLine}${instructions}${receiptLine}\n\nGarde cet e-mail : le lien te permet de récupérer ton accès à tout moment.`,
    }),
    notifyCreator(
      order.creator_id,
      "sale",
      `Nouvelle vente : ${title}`,
      saleAlert({ productTitle: title, amount: order.amount_xof, bump: order.bump_included, channel: channelLabel(paid.channel) }) + answerLines +
        (receipt ? `\nReçu vérifié par Maketia : ${receipt}` : ""),
    ),
    queueFollowUp(order.id, "thanks"),
  ]);
  return "done";
}
