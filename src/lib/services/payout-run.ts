import "server-only";
import { one, q } from "../db/index.ts";
import { computeSplit, formatXof } from "../core/money.ts";
import { envFlag, envOptional } from "../env.ts";
import { notifyCreator } from "./notify.ts";
import { geniusPayPayout } from "./geniuspay.ts";

/**
 * Reversement hebdomadaire, uniquement pour le mode « platform » des créateurs tiers.
 * Ne tourne que si ALLOW_THIRD_PARTY_COLLECTION=true, c'est-à-dire quand le cadre légal est en place.
 * Les ventes de moins de 72 h attendent, pour laisser passer les remboursements.
 */
export async function runPayouts(now = new Date()): Promise<{ payouts: number; skipped: string }> {
  if (!envFlag("ALLOW_THIRD_PARTY_COLLECTION")) return { payouts: 0, skipped: "encaissement pour compte de tiers désactivé" };
  const cutoff = new Date(now.getTime() - 72 * 3_600_000).toISOString();
  const creators = await q<{ id: string; payout_name: string | null; payout_phone: string | null; payout_operator: string | null; commission_bps: number }>`
    select id, payout_name, payout_phone, payout_operator, commission_bps from profiles
    where payment_mode = 'platform' and not is_platform_owner and payout_status = 'active'`;
  let count = 0;
  for (const c of creators) {
    if (!c.payout_phone || !c.payout_operator) continue;
    const orders = await q<{ id: string; amount_xof: number }>`
      select id, amount_xof from orders
      where creator_id = ${c.id} and status = 'paid' and payment_mode = 'platform' and payout_id is null and paid_at <= ${cutoff}`;
    if (!orders.length) continue;
    const total = orders.reduce((s, o) => s + computeSplit(o.amount_xof, c.commission_bps).creator, 0);
    if (total < 500) continue;

    const payout = await one<{ id: string }>`
      insert into payouts (creator_id, amount_xof, mobile, operator)
      values (${c.id}, ${total}, ${c.payout_phone}, ${c.payout_operator}) returning id`;
    if (!payout) continue;
    await q`update orders set payout_id = ${payout.id} where id = any(${orders.map((o) => o.id)}::uuid[]) and payout_id is null`;

    const waveKey = envOptional("WAVE_PAYOUT_API_KEY");
    if (envOptional("GENIUSPAY_PAYOUT_WALLET_ID")) {
      // GeniusPay verse sur Wave, Orange Money, MTN et Moov depuis le portefeuille de la plateforme.
      try {
        const res = await geniusPayPayout({
          amountXof: total,
          name: c.payout_name,
          phone: c.payout_phone,
          operator: c.payout_operator as "wave" | "orange" | "mtn" | "moov",
          idempotencyKey: payout.id,
        });
        await q`
          update payouts set status = ${res.status === "completed" ? "succeeded" : "processing"}, provider_ref = ${res.reference},
            fee_xof = ${res.fees}, sent_at = now()
          where id = ${payout.id}`;
        await notifyCreator(c.id, "payout", "Versement envoyé", `💸 ${formatXof(total)} viennent d'être envoyés sur ton numéro Mobile Money.`);
      } catch (e) {
        const msg = e instanceof Error ? e.message : "erreur inconnue";
        await q`update payouts set status = 'failed', error = ${msg}, sent_at = now() where id = ${payout.id}`;
      }
    } else if (c.payout_operator === "wave" && waveKey) {
      const res = await fetch("https://api.wave.com/v1/payout", {
        method: "POST",
        headers: { Authorization: `Bearer ${waveKey}`, "Content-Type": "application/json", "Idempotency-Key": payout.id },
        body: JSON.stringify({
          currency: "XOF",
          receive_amount: String(total),
          mobile: c.payout_phone,
          name: c.payout_name ?? undefined,
          client_reference: payout.id,
          payment_reason: "Ventes Maketia",
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { id?: string; status?: string; fee?: string; payout_error?: { error_message?: string } };
      const ok = res.ok && json.status !== "failed";
      const status = ok ? (json.status === "succeeded" ? "succeeded" : "processing") : "failed";
      const error = ok ? null : json.payout_error?.error_message ?? `HTTP ${res.status}`;
      await q`
        update payouts set status = ${status}, provider_ref = ${json.id ?? null}, fee_xof = ${json.fee ? Number(json.fee) : null},
          error = ${error}, sent_at = now()
        where id = ${payout.id}`;
      if (ok) await notifyCreator(c.id, "payout", "Versement envoyé", `💸 ${formatXof(total)} viennent d'être envoyés sur ton numéro Wave.`);
    } else {
      // Autres opérateurs : versement à faire à la main par le propriétaire, depuis le tableau des versements.
      await q`update payouts set status = 'manual' where id = ${payout.id}`;
    }
    count++;
  }
  return { payouts: count, skipped: "" };
}
