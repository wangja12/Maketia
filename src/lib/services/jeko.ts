import "server-only";
import { env } from "../env.ts";
import { ivorianPhone } from "../core/pay-methods.ts";
export { verifyJekoWebhook } from "../core/jeko-signature.ts";

/**
 * Jèko (Abidjan, partenaire technique de Julaya, établissement de paiement agréé BCEAO).
 * Encaissement Wave, Orange Money, MTN, Moov et Djamo en FCFA, sur le magasin JEKO_STORE_ID.
 * Doc : developer.jeko.africa (Checkout, API direct, webhooks).
 * JEKO_BASE_URL permet de changer d'adresse sans toucher au code.
 */

function apiBase(): string {
  return (process.env.JEKO_BASE_URL || "https://api.jeko.africa").replace(/\/$/, "");
}

export function jekoEnabled(): boolean {
  return !!(process.env.JEKO_API_KEY && process.env.JEKO_API_KEY_ID && process.env.JEKO_STORE_ID);
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${apiBase()}${path}`, {
    ...init,
    headers: {
      "X-API-KEY": env("JEKO_API_KEY"),
      "X-API-KEY-ID": env("JEKO_API_KEY_ID"),
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    cache: "no-store",
  });
  const body = (await res.json().catch(() => null)) as (T & { data?: T; message?: string; error?: string }) | null;
  if (!res.ok || !body) throw new Error(`Jèko ${path} : ${body?.message ?? body?.error ?? res.status}`);
  // Selon les réponses, l'objet est à la racine ou dans « data ».
  return (body.data ?? body) as T;
}

export interface JekoPaymentRequest {
  id: string;
  storeId?: string;
  reference?: string;
  status: "pending" | "success" | "error" | string;
  paymentMethod?: string;
  amountCents?: number;
  currency?: string;
  redirectUrl?: string;
  errorReason?: string | null;
  transaction?: { amountCents?: number; amount?: number; fees?: number; status?: string; currency?: string } | null;
}

/**
 * Crée une demande de paiement et renvoie l'adresse où envoyer l'acheteur.
 * Avec un numéro ivoirien, l'acheteur va directement chez son opérateur (Wave et Orange : leur page ; MTN et Moov : demande de code sur le téléphone).
 */
export async function createJekoPayment(p: {
  amountXof: number;
  orderReference: string;
  phone: string | null;
  paymentMethod: string;
  successUrl: string;
  errorUrl: string;
}): Promise<{ url: string; providerRef: string }> {
  const payerPhone = ivorianPhone(p.phone);
  const data = await call<JekoPaymentRequest>("/partner_api/payment_requests", {
    method: "POST",
    body: JSON.stringify({
      storeId: env("JEKO_STORE_ID"),
      amountCents: Math.round(p.amountXof) * 100,
      currency: "XOF",
      reference: p.orderReference,
      paymentDetails: {
        type: "redirect",
        data: { paymentMethod: p.paymentMethod, successUrl: p.successUrl, errorUrl: p.errorUrl },
      },
      ...(payerPhone ? { forceProviderDirect: true, payerPhone } : {}),
    }),
  });
  if (!data.redirectUrl || !data.id) throw new Error("Jèko n'a pas renvoyé de page de paiement.");
  return { url: data.redirectUrl, providerRef: data.id };
}

export async function getJekoPayment(id: string): Promise<JekoPaymentRequest> {
  return call<JekoPaymentRequest>(`/partner_api/payment_requests/${encodeURIComponent(id)}`);
}

/** Montant réellement payé en FCFA, ou null si la réponse ne le donne pas en centimes (on ne livre pas à l'aveugle). */
export function jekoPaidXof(pay: JekoPaymentRequest): number | null {
  const cents = pay.transaction?.amountCents ?? pay.amountCents;
  return typeof cents === "number" && Number.isFinite(cents) ? Math.round(cents / 100) : null;
}
