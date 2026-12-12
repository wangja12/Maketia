import "server-only";
import { one, q } from "../db/index.ts";
import { routeFor, verifyTransaction, type CreatorPaymentProfile } from "./paystack.ts";
import { fromPaystackAmount } from "../core/money.ts";
import { fulfillOrder } from "./fulfillment.ts";

export async function creatorPaymentProfile(creatorId: string): Promise<CreatorPaymentProfile | null> {
  return one<CreatorPaymentProfile>`
    select id, payment_mode, paystack_secret_enc, paystack_subaccount_code, is_platform_owner, commission_bps
    from profiles where id = ${creatorId}`;
}

/** Clé secrète Paystack qui a servi à encaisser cette commande. */
export async function secretForOrder(order: { creator_id: string; payment_mode: string; amount_xof: number }): Promise<string> {
  const profile = await creatorPaymentProfile(order.creator_id);
  if (!profile) throw new Error("Créateur introuvable.");
  // On se fie au mode enregistré sur la commande, pas au mode actuel du profil.
  const route = await routeFor({ ...profile, payment_mode: order.payment_mode as CreatorPaymentProfile["payment_mode"] }, order.amount_xof);
  return route.secretKey;
}

/**
 * Vérifie une commande directement auprès de Paystack et livre l'accès si le paiement est réussi.
 * Sert au webhook et à la page de remerciement (si le webhook arrive après le retour de l'acheteur).
 */
export async function confirmWithPaystack(reference: string): Promise<"paid" | "pending" | "failed" | "unknown"> {
  const order = await one<{ status: string; creator_id: string; payment_mode: string; amount_xof: number }>`
    select status, creator_id, payment_mode, amount_xof from orders where reference = ${reference}`;
  if (!order) return "unknown";
  if (order.status === "paid") return "paid";
  const secret = await secretForOrder(order);
  const tx = await verifyTransaction(secret, reference);
  if (tx.status === "success" && tx.currency === "XOF") {
    const r = await fulfillOrder(reference, { amountXof: fromPaystackAmount(tx.amount), channel: tx.channel });
    return r === "done" || r === "already" ? "paid" : "failed";
  }
  if (tx.status === "failed" || tx.status === "abandoned") {
    await q`update orders set status = 'failed' where reference = ${reference} and status = 'pending'`;
    return "failed";
  }
  return "pending";
}
