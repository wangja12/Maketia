import "server-only";
import { one, q } from "../db/index.ts";
import { computeSplit } from "../core/money.ts";

/** Délai avant qu'une vente puisse être retirée : laisse passer les remboursements et les contestations. */
export const HOLD_HOURS = 72;
/** Retrait minimum, pour que les frais de versement restent raisonnables. */
export const MIN_WITHDRAWAL_XOF = 500;

export interface Earnings {
  /** Part du créateur sur les ventes de plus de 72 h, pas encore versée. */
  available: number;
  /** Ventes trop récentes : elles deviennent disponibles après 72 h. */
  waiting: number;
  orderIds: string[];
}

/**
 * Gains d'un créateur sur les ventes encaissées par Maketia (mode « platform »), commission, frais et affiliés déduits.
 * La part figée au paiement fait foi ; elle n'est recalculée que pour une vente qui ne l'a pas.
 */
export async function creatorEarnings(creatorId: string, commissionBps: number, now = new Date()): Promise<Earnings> {
  const cutoff = new Date(now.getTime() - HOLD_HOURS * 3_600_000);
  const orders = await q<{ id: string; amount_xof: number; commission_xof: number | null; payment_fee_xof: number | null; paid_at: Date | string }>`
    select id, amount_xof, commission_xof, payment_fee_xof, paid_at from orders
    where creator_id = ${creatorId} and status = 'paid' and payment_mode = 'platform' and payout_id is null`;
  const share = (o: (typeof orders)[number]) =>
    o.commission_xof != null ? Math.max(0, o.amount_xof - o.commission_xof - (o.payment_fee_xof ?? 0)) : computeSplit(o.amount_xof, commissionBps).creator;
  const ready = orders.filter((o) => new Date(o.paid_at) <= cutoff);
  const later = orders.filter((o) => new Date(o.paid_at) > cutoff);
  const affiliates = async (ids: string[]) => {
    if (!ids.length) return 0;
    const r = await one<{ n: number }>`
      select coalesce(sum(amount_xof), 0)::int as n from commissions
      where order_id = any(${ids}::uuid[]) and kind = 'affiliate' and payer = 'platform' and status <> 'cancelled'`;
    return r?.n ?? 0;
  };
  const readyIds = ready.map((o) => o.id);
  const available = Math.max(0, ready.reduce((s, o) => s + share(o), 0) - (await affiliates(readyIds)));
  const waiting = Math.max(0, later.reduce((s, o) => s + share(o), 0) - (await affiliates(later.map((o) => o.id))));
  return { available, waiting, orderIds: readyIds };
}

export type WithdrawalResult = { ok: true; payoutId: string; amount: number } | { ok: false; error: string };

/**
 * Le créateur demande le retrait de ses gains disponibles : on crée un versement « en attente »
 * et on y rattache les ventes, dans une seule requête pour qu'une vente ne soit jamais versée deux fois.
 */
export async function requestWithdrawal(creatorId: string, now = new Date()): Promise<WithdrawalResult> {
  const p = await one<{ payout_phone: string | null; payout_operator: string | null; payout_status: string; kyc_status: string; commission_bps: number; is_platform_owner: boolean }>`
    select payout_phone, payout_operator, payout_status, kyc_status, commission_bps, is_platform_owner from profiles where id = ${creatorId}`;
  if (!p) return { ok: false, error: "Compte introuvable." };
  if (p.is_platform_owner) return { ok: false, error: "Tes propres ventes arrivent déjà sur ton compte." };
  if (!p.payout_phone || !p.payout_operator || p.payout_status !== "active") return { ok: false, error: "Ajoute d'abord ton numéro Mobile Money dans Réglages." };
  if (p.kyc_status !== "approved") return { ok: false, error: "Ta pièce d'identité doit être validée avant le premier retrait." };
  const open = await one<{ id: string }>`select id from payouts where creator_id = ${creatorId} and status in ('queued','processing') limit 1`;
  if (open) return { ok: false, error: "Un retrait est déjà en cours. Attends qu'il soit versé." };
  const e = await creatorEarnings(creatorId, p.commission_bps, now);
  if (e.available < MIN_WITHDRAWAL_XOF) return { ok: false, error: `Le retrait minimum est de ${MIN_WITHDRAWAL_XOF} F.` };
  const row = await one<{ id: string; linked: number }>`
    with p as (
      insert into payouts (creator_id, amount_xof, mobile, operator, status)
      values (${creatorId}, ${e.available}, ${p.payout_phone}, ${p.payout_operator}, 'queued') returning id
    ), u as (
      update orders set payout_id = (select id from p)
      where id = any(${e.orderIds}::uuid[]) and payout_id is null returning id
    )
    select (select id from p) as id, (select count(*)::int from u) as linked`;
  if (!row) return { ok: false, error: "Réessaie dans un instant." };
  if (row.linked !== e.orderIds.length) {
    // Une autre demande a pris une partie des ventes en même temps : on annule celle-ci.
    await q`update orders set payout_id = null where payout_id = ${row.id}`;
    await q`delete from payouts where id = ${row.id}`;
    return { ok: false, error: "Réessaie dans un instant." };
  }
  return { ok: true, payoutId: row.id, amount: e.available };
}
