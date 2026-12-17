import { releaseDiscount } from "./discount-reserve.ts";
import "server-only";
import { q } from "../db/index.ts";
import { siteUrl } from "../env.ts";
import { initializeTransaction, PaymentNotAllowed, routeFor, type PaymentRoute } from "./paystack.ts";
import { createGeniusPayPayment } from "./geniuspay.ts";
import { createJekoPayment } from "./jeko.ts";
import { activeProvider, geniusPayAllowedFor } from "./payments.ts";
import { creatorPaymentProfile } from "./orders.ts";
import { geniusPayMethod, jekoMethod, type PayMethodId } from "../core/pay-methods.ts";

export type PaymentPlan =
  | { ok: true; provider: "geniuspay" | "jeko" | "paystack"; paymentMode: string; route: PaymentRoute | null }
  | { ok: false; status: number; error: string };

/** Choisit le moyen d'encaisser pour ce créateur et ce montant, avant de créer la commande. */
export async function planPayment(creatorId: string, amountXof: number): Promise<PaymentPlan> {
  const creator = await creatorPaymentProfile(creatorId);
  if (!creator) return { ok: false, status: 404, error: "Vendeur introuvable." };
  const provider = activeProvider();
  if (provider === "geniuspay" || provider === "jeko") {
    if (!geniusPayAllowedFor(creator)) return { ok: false, status: 503, error: "Le paiement n'est pas encore ouvert pour ce produit." };
    return { ok: true, provider, paymentMode: "platform", route: null };
  }
  try {
    const route = await routeFor(creator, amountXof);
    return { ok: true, provider: "paystack", paymentMode: creator.payment_mode, route };
  } catch (e) {
    if (e instanceof PaymentNotAllowed) return { ok: false, status: 503, error: "Le paiement n'est pas encore ouvert pour ce produit." };
    throw e;
  }
}

/** Ouvre la page de paiement pour une commande déjà enregistrée. Renvoie l'adresse où envoyer l'acheteur. */
export async function openPayment(
  plan: Extract<PaymentPlan, { ok: true }>,
  o: { reference: string; amountXof: number; email: string; name: string | null; phone: string | null; description: string; metadata: Record<string, unknown>; method?: PayMethodId | null },
): Promise<{ url: string } | { error: string }> {
  const back = `${siteUrl()}/merci/${o.reference}`;
  try {
    if (plan.provider === "geniuspay") {
      const pay = await createGeniusPayPayment({
        amountXof: o.amountXof,
        orderReference: o.reference,
        email: o.email,
        name: o.name,
        phone: o.phone,
        description: o.description,
        successUrl: back,
        errorUrl: back,
        metadata: o.metadata,
        paymentMethod: geniusPayMethod(o.method ?? null),
      });
      await q`update orders set provider_ref = ${pay.providerRef} where reference = ${o.reference}`;
      return { url: pay.url };
    }
    if (plan.provider === "jeko") {
      const method = jekoMethod(o.method ?? null);
      if (!method) {
        await q`update orders set status = 'failed' where reference = ${o.reference}`;
        await releaseDiscount({ reference: o.reference }).catch(() => {});
        return { error: "Choisis Wave, Orange Money, MTN ou Moov pour payer." };
      }
      const pay = await createJekoPayment({
        amountXof: o.amountXof,
        orderReference: o.reference,
        phone: o.phone,
        paymentMethod: method,
        successUrl: back,
        errorUrl: back,
      });
      await q`update orders set provider_ref = ${pay.providerRef} where reference = ${o.reference}`;
      return { url: pay.url };
    }
    const tx = await initializeTransaction(plan.route!, {
      email: o.email,
      amountXof: o.amountXof,
      reference: o.reference,
      callbackUrl: back,
      metadata: { ...o.metadata, product_title: o.description },
    });
    return { url: tx.authorization_url };
  } catch (e) {
    console.error(`[checkout] ${plan.provider}`, e);
    await q`update orders set status = 'failed' where reference = ${o.reference}`;
    await releaseDiscount({ reference: o.reference }).catch(() => {});
    return { error: "Le service de paiement ne répond pas. Réessaie dans un instant." };
  }
}
