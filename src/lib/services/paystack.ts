import "server-only";
import { decryptSecret } from "../core/cryptobox.ts";
import { toPaystackAmount, CURRENCY } from "../core/money.ts";
import { env, envFlag } from "../env.ts";

const API = "https://api.paystack.co";

export interface CreatorPaymentProfile {
  id: string;
  payment_mode: "platform" | "own_account" | "subaccount";
  paystack_secret_enc: string | null;
  paystack_subaccount_code: string | null;
  is_platform_owner: boolean;
  commission_bps: number;
}

export interface PaymentRoute {
  secretKey: string;
  subaccount: string | null;
  /** Part de la plateforme prélevée par Paystack au moment du paiement (mode compte secondaire). */
  transactionChargeXof: number | null;
}

export class PaymentNotAllowed extends Error {}

/**
 * Choisit le compte Paystack qui encaisse, en respectant les garde-fous BCEAO :
 * la plateforme n'encaisse pour un autre créateur que si c'est explicitement autorisé.
 */
export async function routeFor(creator: CreatorPaymentProfile, amountXof: number): Promise<PaymentRoute> {
  switch (creator.payment_mode) {
    case "platform":
      if (!creator.is_platform_owner && !envFlag("ALLOW_THIRD_PARTY_COLLECTION")) {
        throw new PaymentNotAllowed("La plateforme n'encaisse pas pour le compte d'autres créateurs (agrément BCEAO requis).");
      }
      return { secretKey: env("PAYSTACK_SECRET_KEY"), subaccount: null, transactionChargeXof: null };
    case "subaccount":
      if (!envFlag("ALLOW_PAYSTACK_SUBACCOUNTS") || !creator.paystack_subaccount_code) {
        throw new PaymentNotAllowed("Le partage automatique Paystack n'est pas encore activé pour ce créateur.");
      }
      return {
        secretKey: env("PAYSTACK_SECRET_KEY"),
        subaccount: creator.paystack_subaccount_code,
        transactionChargeXof: Math.round((amountXof * creator.commission_bps) / 10_000),
      };
    case "own_account": {
      if (!creator.paystack_secret_enc) {
        throw new PaymentNotAllowed("Ce créateur n'a pas encore relié son compte Paystack.");
      }
      return { secretKey: await decryptSecret(creator.paystack_secret_enc, env("ENCRYPTION_KEY")), subaccount: null, transactionChargeXof: null };
    }
  }
}

async function call<T>(secretKey: string, path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${secretKey}`, "Content-Type": "application/json", ...(init?.headers ?? {}) },
    cache: "no-store",
  });
  const json = (await res.json().catch(() => null)) as { status?: boolean; message?: string; data?: T } | null;
  if (!res.ok || !json?.status) {
    throw new Error(`Paystack ${path} : ${json?.message ?? res.statusText}`);
  }
  return json.data as T;
}

export async function initializeTransaction(route: PaymentRoute, p: {
  email: string;
  amountXof: number;
  reference: string;
  callbackUrl: string;
  metadata: Record<string, unknown>;
}): Promise<{ authorization_url: string; reference: string }> {
  const body: Record<string, unknown> = {
    email: p.email,
    amount: toPaystackAmount(p.amountXof),
    currency: CURRENCY,
    reference: p.reference,
    callback_url: p.callbackUrl,
    channels: ["mobile_money", "card"],
    metadata: JSON.stringify(p.metadata),
  };
  if (route.subaccount) {
    body.subaccount = route.subaccount;
    body.bearer = "subaccount";
    if (route.transactionChargeXof != null) body.transaction_charge = toPaystackAmount(route.transactionChargeXof);
  }
  return call(route.secretKey, "/transaction/initialize", { method: "POST", body: JSON.stringify(body) });
}

export interface VerifiedTransaction {
  status: string;
  reference: string;
  amount: number;
  currency: string;
  channel: string | null;
  customer?: { email?: string };
}

export async function verifyTransaction(secretKey: string, reference: string): Promise<VerifiedTransaction> {
  return call(secretKey, `/transaction/verify/${encodeURIComponent(reference)}`);
}

/** Libellé lisible du moyen de paiement. */
export function channelLabel(channel: string | null | undefined): string | null {
  if (!channel) return null;
  if (channel === "mobile_money") return "Mobile Money";
  if (channel === "card") return "carte";
  if (channel === "wave") return "Wave";
  if (channel === "orange_money") return "Orange Money";
  if (channel === "mtn_money") return "MTN MoMo";
  if (channel === "moov_money") return "Moov Money";
  return channel;
}
