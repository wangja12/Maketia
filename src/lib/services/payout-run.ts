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
    where payment_mode = 'platform' and not is_platform_owner and payout_status = 'active' and kyc_status = 'approved'`;
  let count = 0;
  for (const c of creators) {
    if (!c.payout_phone || !c.payout_operator) continue;
    const orders = await q<{ id: string; amount_xof: number; commission_xof: number | null; payment_fee_xof: number | null }>`
      select id, amount_xof, commission_xof, payment_fee_xof from orders
      where creator_id = ${c.id} and status = 'paid' and payment_mode = 'platform' and payout_id is null and paid_at <= ${cutoff}`;
    if (!orders.length) continue;
    // Part des affiliés payée par Maketia sur ces ventes : retirée du versement du créateur.
    const aff = await one<{ n: number }>`
      select coalesce(sum(amount_xof), 0)::int as n from commissions
      where order_id = any(${orders.map((o) => o.id)}::uuid[]) and kind = 'affiliate' and payer = 'platform' and status <> 'cancelled'`;
    // Part figée au paiement (commission et frais de paiement) ; recalculée seulement pour une vente qui n'en a pas.
    const total = orders.reduce((s, o) => s + (o.commission_xof != null
      ? Math.max(0, o.amount_xof - o.commission_xof - (o.payment_fee_xof ?? 0))
      : computeSplit(o.amount_xof, c.commission_bps).creator), 0) - (aff?.n ?? 0);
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
  count += await payCommissions(now);
  return { payouts: count, skipped: "" };
}

/**
 * Commissions dues par Maketia (affiliés des ventes encaissées par Maketia, parts des offres Maketia) :
 * regroupées par bénéficiaire, une fois le délai passé, vers son numéro Mobile Money.
 */
async function payCommissions(now: Date): Promise<number> {
  const due = await q<{ beneficiary_id: string; total: number; ids: string[]; payout_name: string | null; payout_phone: string | null; payout_operator: string | null }>`
    select c.beneficiary_id, sum(c.amount_xof)::int as total, array_agg(c.id::text) as ids,
           p.payout_name, p.payout_phone, p.payout_operator
    from commissions c join profiles p on p.id = c.beneficiary_id
    where c.payer = 'platform' and c.status = 'pending' and c.payout_id is null and c.available_at <= ${now.toISOString()}
      and p.payout_phone is not null and p.payout_operator is not null
    group by c.beneficiary_id, p.payout_name, p.payout_phone, p.payout_operator`;
  let count = 0;
  for (const d of due) {
    if (d.total < 500 || !d.payout_phone || !d.payout_operator) continue;
    const payout = await one<{ id: string }>`
      insert into payouts (creator_id, amount_xof, mobile, operator)
      values (${d.beneficiary_id}, ${d.total}, ${d.payout_phone}, ${d.payout_operator}) returning id`;
    if (!payout) continue;
    await q`update commissions set payout_id = ${payout.id} where id = any(${d.ids}::uuid[]) and payout_id is null`;
    if (!envOptional("GENIUSPAY_PAYOUT_WALLET_ID")) {
      await q`update payouts set status = 'manual' where id = ${payout.id}`;
      count++;
      continue;
    }
    try {
      const res = await geniusPayPayout({
        amountXof: d.total,
        name: d.payout_name,
        phone: d.payout_phone,
        operator: d.payout_operator as "wave" | "orange" | "mtn" | "moov",
        idempotencyKey: payout.id,
      });
      const ok = res.status === "completed";
      await q`
        update payouts set status = ${ok ? "succeeded" : "processing"}, provider_ref = ${res.reference}, fee_xof = ${res.fees}, sent_at = now()
        where id = ${payout.id}`;
      if (ok) await q`update commissions set status = 'paid', paid_at = now() where payout_id = ${payout.id}`;
      await notifyCreator(d.beneficiary_id, "payout", "Commissions versées", `💸 ${formatXof(d.total)} de commissions viennent d'être envoyés sur ton numéro Mobile Money.`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "erreur inconnue";
      await q`update payouts set status = 'failed', error = ${msg}, sent_at = now() where id = ${payout.id}`;
      await q`update commissions set payout_id = null where payout_id = ${payout.id}`;
    }
    count++;
  }
  return count;
}
