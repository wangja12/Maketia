import { releaseDiscount } from "./discount-reserve.ts";
import "server-only";
import { one, q } from "../db/index.ts";
import { routeFor, verifyTransaction, type CreatorPaymentProfile } from "./paystack.ts";
import { fromPaystackAmount } from "../core/money.ts";
import { fulfillOrder } from "./fulfillment.ts";
import { getGeniusPayPayment } from "./geniuspay.ts";
import { getJekoPayment, jekoPaidXof } from "./jeko.ts";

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
 * Vérifie une commande directement auprès du prestataire de paiement et livre l'accès si le paiement est réussi.
 * Sert aux webhooks et à la page de remerciement (si le webhook arrive après le retour de l'acheteur).
 */
export async function confirmPayment(reference: string): Promise<"paid" | "pending" | "failed" | "unknown"> {
  const order = await one<{ status: string; creator_id: string; payment_mode: string; amount_xof: number; payment_provider: string; provider_ref: string | null }>`
    select status, creator_id, payment_mode, amount_xof, payment_provider, provider_ref from orders where reference = ${reference}`;
  if (!order) return "unknown";
  if (order.status === "paid") return "paid";

  if (order.payment_provider === "geniuspay") {
    if (!order.provider_ref) return "pending";
    const pay = await getGeniusPayPayment(order.provider_ref);
    const ownOrder = (pay.metadata as { order_reference?: string } | null)?.order_reference === reference;
    // XOF et XAF ont la même valeur (655,957 pour 1 euro) : un paiement en XAF ne passe que si ENABLE_XAF est ouvert.
    if (ownOrder && pay.status === "completed" && (pay.currency === "XOF" || (pay.currency === "XAF" && process.env.ENABLE_XAF === "true"))) {
      const r = await fulfillOrder(reference, { amountXof: Math.round(Number(pay.amount)), channel: pay.payment_provider ?? pay.payment_method ?? null });
      return r === "done" || r === "already" ? "paid" : "failed";
    }
    if (["failed", "expired", "cancelled"].includes(pay.status)) {
      await q`update orders set status = 'failed' where reference = ${reference} and status = 'pending'`;
      await releaseDiscount({ reference }).catch(() => {});
      return "failed";
    }
    return "pending";
  }

  if (order.payment_provider === "jeko") {
    if (!order.provider_ref) return "pending";
    const pay = await getJekoPayment(order.provider_ref);
    const ownOrder = !pay.reference || pay.reference === reference;
    const currency = pay.transaction?.currency ?? pay.currency ?? "XOF";
    if (ownOrder && pay.status === "success" && currency === "XOF") {
      const paid = jekoPaidXof(pay);
      if (paid == null) {
        console.warn("[jeko] montant absent de la réponse, commande laissée en attente", reference);
        return "pending";
      }
      const r = await fulfillOrder(reference, { amountXof: paid, channel: pay.paymentMethod ?? null });
      return r === "done" || r === "already" ? "paid" : "failed";
    }
    if (pay.status === "error") {
      await q`update orders set status = 'failed' where reference = ${reference} and status = 'pending'`;
      await releaseDiscount({ reference }).catch(() => {});
      return "failed";
    }
    return "pending";
  }

  const secret = await secretForOrder(order);
  const tx = await verifyTransaction(secret, reference);
  if (tx.status === "success" && tx.currency === "XOF") {
    const r = await fulfillOrder(reference, { amountXof: fromPaystackAmount(tx.amount), channel: tx.channel });
    return r === "done" || r === "already" ? "paid" : "failed";
  }
  if (tx.status === "failed" || tx.status === "abandoned") {
    await q`update orders set status = 'failed' where reference = ${reference} and status = 'pending'`;
    await releaseDiscount({ reference }).catch(() => {});
    return "failed";
  }
  return "pending";
}

/** Ancien nom, gardé pour le webhook Paystack. */
export const confirmWithPaystack = confirmPayment;
