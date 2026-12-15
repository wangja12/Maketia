import "server-only";
import { one, q } from "../db/index.ts";
import { env, envFlag } from "../env.ts";
import { activeProvider } from "./payments.ts";

/**
 * Relie le numéro Mobile Money d'un créateur à l'encaissement.
 * Le créateur ne voit qu'un formulaire « nom + opérateur + numéro » ; tout le reste se fait ici.
 */

type Operator = "wave" | "orange" | "mtn" | "moov";

const OPERATOR_HINTS: Record<Operator, RegExp> = {
  wave: /wave/i,
  orange: /orange/i,
  mtn: /mtn|momo/i,
  moov: /moov|flooz/i,
};

interface PaystackBank {
  name: string;
  code: string;
  type?: string;
  currency?: string;
}

async function paystack<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`https://api.paystack.co${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${env("PAYSTACK_SECRET_KEY")}`, "Content-Type": "application/json" },
    cache: "no-store",
  });
  const json = (await res.json().catch(() => null)) as { status?: boolean; message?: string; data?: T } | null;
  if (!res.ok || !json?.status) throw new Error(json?.message ?? `Paystack ${res.status}`);
  return json.data as T;
}

/** Codes Paystack des portefeuilles Mobile Money en XOF (Wave, Orange, MTN, Moov…). */
export async function mobileMoneyProviders(): Promise<PaystackBank[]> {
  return paystack<PaystackBank[]>("/bank?currency=XOF&type=mobile_money");
}

/** Numéro local ivoirien (10 chiffres) attendu comme « numéro de compte » Mobile Money. */
export function localNumber(e164: string): string {
  return e164.startsWith("+225") ? e164.slice(4) : e164.replace(/^\+/, "");
}

export async function connectPayout(creatorId: string, p: { name: string; operator: Operator; phone: string }): Promise<{ ok: boolean; message: string }> {
  const profile = await one<{ commission_bps: number; is_platform_owner: boolean; paystack_subaccount_code: string | null }>`
    select commission_bps, is_platform_owner, paystack_subaccount_code from profiles where id = ${creatorId}`;
  if (!profile) return { ok: false, message: "Profil introuvable." };

  await q`update profiles set payout_name = ${p.name}, payout_operator = ${p.operator}, payout_phone = ${p.phone} where id = ${creatorId}`;

  // Le propriétaire encaisse sur le compte de la plateforme : pas de compte secondaire à créer.
  if (profile.is_platform_owner) {
    await q`update profiles set payment_mode = 'platform', payout_status = 'active', payout_error = null where id = ${creatorId}`;
    return { ok: true, message: "Ton numéro est enregistré. Tes ventes arrivent sur le compte Paystack de la plateforme." };
  }

  if (activeProvider() === "paystack" && envFlag("ALLOW_PAYSTACK_SUBACCOUNTS")) {
    try {
      const providers = await mobileMoneyProviders();
      const provider = providers.find((b) => OPERATOR_HINTS[p.operator].test(b.name));
      if (!provider) {
        throw new Error("Paystack ne propose pas encore cet opérateur pour les versements. Choisis un autre numéro (Wave, Orange ou MTN).");
      }
      const percentage = (profile.commission_bps ?? 1000) / 100;
      const sub = await paystack<{ subaccount_code: string }>("/subaccount", {
        method: "POST",
        body: JSON.stringify({
          business_name: p.name,
          settlement_bank: provider.code,
          account_number: localNumber(p.phone),
          percentage_charge: percentage,
          description: `Créateur Maketia ${creatorId}`,
        }),
      });
      await q`
        update profiles set payment_mode = 'subaccount', paystack_subaccount_code = ${sub.subaccount_code},
          payout_status = 'active', payout_error = null
        where id = ${creatorId}`;
      return { ok: true, message: "C'est relié. À chaque vente, Paystack te verse ta part directement sur ce numéro." };
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Erreur inconnue.";
      await q`update profiles set payout_status = 'error', payout_error = ${msg} where id = ${creatorId}`;
      return { ok: false, message: `Le versement automatique n'a pas pu être activé : ${msg}` };
    }
  }

  if (envFlag("ALLOW_THIRD_PARTY_COLLECTION")) {
    await q`update profiles set payment_mode = 'platform', payout_status = 'active', payout_error = null where id = ${creatorId}`;
    return { ok: true, message: "C'est enregistré. Tes gains te sont reversés chaque semaine sur ce numéro." };
  }

  await q`update profiles set payout_status = 'pending' where id = ${creatorId}`;
  return { ok: true, message: "Ton numéro est enregistré. Les ventes s'ouvriront dès que le versement automatique sera activé sur Maketia." };
}
