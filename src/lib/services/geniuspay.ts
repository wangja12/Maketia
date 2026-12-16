import "server-only";
import { zoneForPhone } from "../core/currency-zone.ts";
import { env, envOptional } from "../env.ts";
export { verifyGeniusPayWebhook } from "../core/geniuspay-signature.ts";

/**
 * GeniusPay (Abidjan) : page de paiement hébergée Wave, Orange Money, MTN, Moov et carte, en FCFA.
 * GeniusPay a changé d'adresse en décembre 2026 : l'ancienne base pay.genius.ci est remplacée par geniuspay.ci.
 * GENIUSPAY_BASE_URL permet de la changer sans toucher au code.
 */

function apiBase(): string {
  return `${(process.env.GENIUSPAY_BASE_URL || "https://geniuspay.ci").replace(/\/$/, "")}/api/v1/merchant`;
}

export function geniusPayEnabled(): boolean {
  return !!(process.env.GENIUSPAY_API_KEY && process.env.GENIUSPAY_SECRET_KEY);
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${apiBase()}${path}`, {
    ...init,
    headers: {
      "X-API-Key": env("GENIUSPAY_API_KEY"),
      "X-API-Secret": env("GENIUSPAY_SECRET_KEY"),
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    cache: "no-store",
  });
  const json = (await res.json().catch(() => null)) as { success?: boolean; message?: string; data?: T } | null;
  if (!res.ok || !json?.success) throw new Error(`GeniusPay ${path} : ${json?.message ?? res.status}`);
  return json.data as T;
}

export interface GeniusPayPayment {
  reference: string;
  amount: number;
  currency: string;
  status: "pending" | "processing" | "completed" | "failed" | "expired" | "cancelled" | "refunded" | string;
  payment_method?: string | null;
  payment_provider?: string | null;
  checkout_url?: string;
  payment_url?: string;
  metadata?: Record<string, unknown> | null;
}

/** Crée un paiement et renvoie la page de paiement GeniusPay (l'acheteur y choisit Wave, Orange, MTN, Moov ou carte). */
export async function createGeniusPayPayment(p: {
  amountXof: number;
  orderReference: string;
  email: string;
  name: string | null;
  phone: string | null;
  description: string;
  successUrl: string;
  errorUrl: string;
  metadata: Record<string, unknown>;
  /** Code GeniusPay du moyen choisi sur Maketia (wave, orange_money…) : l'acheteur saute la page de choix de GeniusPay. */
  paymentMethod?: string;
}): Promise<{ url: string; providerRef: string }> {
  const zone = zoneForPhone(p.phone);
  const create = (paymentMethod: string | undefined) => call<GeniusPayPayment>("/payments", {
    method: "POST",
    body: JSON.stringify({
      amount: p.amountXof,
      currency: zone?.currency ?? "XOF",
      ...(paymentMethod ? { payment_method: paymentMethod } : {}),
      description: p.description.slice(0, 500),
      success_url: p.successUrl,
      error_url: p.errorUrl,
      customer: { name: p.name ?? undefined, email: p.email, phone: p.phone ?? undefined, country: zone?.country ?? "CI" },
      metadata: { ...p.metadata, order_reference: p.orderReference },
    }),
  });
  let direct = !!p.paymentMethod;
  let data: GeniusPayPayment;
  try {
    data = await create(p.paymentMethod);
  } catch (e) {
    // Moyen refusé ou indisponible chez GeniusPay : on retombe sur sa page de choix plutôt que de bloquer l'achat.
    if (!p.paymentMethod) throw e;
    console.warn("[geniuspay] paiement direct refusé, page de choix utilisée", p.paymentMethod);
    direct = false;
    data = await create(undefined);
  }
  // Avec un moyen choisi, GeniusPay renvoie payment_url (page de l'opérateur) ; sans, checkout_url (sa page de choix).
  const url = direct ? (data.payment_url ?? data.checkout_url) : (data.checkout_url ?? data.payment_url);
  if (!url) throw new Error("GeniusPay n'a pas renvoyé de page de paiement.");
  return { url, providerRef: data.reference };
}

export async function getGeniusPayPayment(providerRef: string): Promise<GeniusPayPayment> {
  return call<GeniusPayPayment>(`/payments/${encodeURIComponent(providerRef)}`);
}

/** Versement Mobile Money à un créateur depuis le portefeuille GeniusPay de la plateforme. */
export async function geniusPayPayout(p: {
  amountXof: number;
  name: string | null;
  phone: string;
  operator: "wave" | "orange" | "mtn" | "moov";
  idempotencyKey: string;
}): Promise<{ reference: string; status: string; fees: number | null }> {
  const provider = { wave: "wave", orange: "orange_money", mtn: "mtn_money", moov: "moov_money" }[p.operator];
  const res = await fetch(`${apiBase()}/payouts`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${envOptional("GENIUSPAY_PAYOUT_TOKEN") ?? env("GENIUSPAY_SECRET_KEY")}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      wallet_id: env("GENIUSPAY_PAYOUT_WALLET_ID"),
      recipient: { name: p.name ?? undefined, phone: p.phone },
      destination: { type: "mobile_money", provider, account: p.phone },
      amount: p.amountXof,
      currency: "XOF",
      description: "Ventes Maketia",
      idempotency_key: p.idempotencyKey,
    }),
    cache: "no-store",
  });
  const json = (await res.json().catch(() => null)) as { success?: boolean; message?: string; data?: { payout?: { reference: string; status: string; fees?: number } } } | null;
  if (!res.ok || !json?.success || !json.data?.payout) throw new Error(json?.message ?? `GeniusPay payout ${res.status}`);
  return { reference: json.data.payout.reference, status: json.data.payout.status, fees: json.data.payout.fees ?? null };
}
