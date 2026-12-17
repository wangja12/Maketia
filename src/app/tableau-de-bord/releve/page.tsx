// Relevés de revenus vérifiables : à montrer à une banque, à un partenaire ou au fisc.
import Link from "next/link";
import { currentUser } from "@/lib/auth/index.ts";
import { q } from "@/lib/db/index.ts";
import { formatXof } from "@/lib/core/money.ts";
import { periodLabel } from "@/lib/core/statement.ts";
import { createStatement } from "./actions.ts";
import { askWithdrawal } from "../payout-actions.ts";
import { creatorEarnings, MIN_WITHDRAWAL_XOF } from "@/lib/services/earnings.ts";
import { one } from "@/lib/db/index.ts";

const PAYOUT_LABEL: Record<string, string> = { queued: "Demandé", processing: "En cours", manual: "En cours", succeeded: "Versé", failed: "Échoué" };

export const metadata = { title: "Relevés de revenus" };
export const dynamic = "force-dynamic";

function options(now = new Date()) {
  const out: { key: string; label: string }[] = [];
  for (let i = 1; i <= 12; i++) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    out.push({ key, label: d.toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }) });
  }
  const y = now.getUTCFullYear();
  out.push({ key: String(y), label: `Année ${y} (jusqu'à aujourd'hui)` }, { key: String(y - 1), label: `Année ${y - 1}` });
  return out;
}

export default async function Statements({ searchParams }: { searchParams: Promise<{ retrait?: string }> }) {
  const user = (await currentUser())!;
  const sp = await searchParams;
  const me = await one<{ commission_bps: number; is_platform_owner: boolean; payment_mode: string }>`
    select commission_bps, is_platform_owner, payment_mode from profiles where id = ${user.id}`;
  const showEarnings = !!me && !me.is_platform_owner && me.payment_mode === "platform";
  const earnings = showEarnings ? await creatorEarnings(user.id, me!.commission_bps) : null;
  const payouts = showEarnings
    ? await q<{ id: string; amount_xof: number; status: string; created_at: Date | string }>`
        select id, amount_xof, status, created_at from payouts where creator_id = ${user.id} order by created_at desc limit 10`
    : [];
  const pending = payouts.some((p) => p.status === "queued" || p.status === "processing");
  const rows = await q<{ code: string; period_start: string; period_end: string; net_xof: number; sales: number; created_at: Date | string }>`
    select code, period_start::text, period_end::text, net_xof, sales, created_at from revenue_statements
    where creator_id = ${user.id} order by created_at desc limit 30`;
  return (
    <>
      {earnings && (
        <section className="ds-block">
          <h2>Mes gains</h2>
          {sp.retrait === "ok" && <p className="small ok-text" role="status">Ta demande de retrait est enregistrée. Tu seras prévenu dès que l'argent est envoyé.</p>}
          {sp.retrait && sp.retrait !== "ok" && <p className="small error" role="alert">{sp.retrait.slice(0, 140)}</p>}
          <div className="ds-stats ds-stats-3">
            <div className="ds-stat"><b>{formatXof(earnings.available)}</b><span>Disponible au retrait</span></div>
            <div className="ds-stat"><b>{formatXof(earnings.waiting)}</b><span>Ventes de moins de 72 h</span></div>
          </div>
          <form action={askWithdrawal}>
            <button type="submit" disabled={pending || earnings.available < MIN_WITHDRAWAL_XOF}>Demander un retrait</button>
          </form>
          <p className="small muted">
            {pending ? "Un retrait est déjà en cours." : `Retrait minimum : ${formatXof(MIN_WITHDRAWAL_XOF)}. L'argent part sur le numéro Mobile Money de tes réglages.`}
          </p>
          {payouts.length > 0 && (
            <ul className="ds-list">
              {payouts.map((p) => (
                <li key={p.id} className="ds-row">
                  <span className="ds-row-main"><b>{PAYOUT_LABEL[p.status] ?? p.status}</b><span className="small muted">{new Date(p.created_at).toLocaleDateString("fr-FR", { dateStyle: "long", timeZone: "Africa/Abidjan" })}</span></span>
                  <b className="ds-amount">{formatXof(p.amount_xof)}</b>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      <h1 className="ds-h1">Relevés de revenus</h1>
      <p className="muted ds-lead">Un relevé reprend tes ventes payées d'une période, avec un code unique. Celui qui le reçoit peut vérifier sur Maketia qu'il est authentique.</p>
      <form action={createStatement} className="ds-inline-form">
        <label htmlFor="periode" className="small muted">Période</label>
        <select id="periode" name="periode" defaultValue={options()[0].key}>
          {options().map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
        </select>
        <button type="submit">Créer le relevé</button>
      </form>
      {rows.length > 0 && (
        <section className="ds-block">
          <h2>Mes relevés</h2>
          <ul className="ds-list">
            {rows.map((r) => (
              <li key={r.code}>
                <Link href={`/releve/${r.code}`} className="ds-row">
                  <span className="ds-row-main"><b>{periodLabel(r.period_start, r.period_end)}</b><span className="small muted">{r.code} · {r.sales} vente{r.sales > 1 ? "s" : ""}</span></span>
                  <b className="ds-amount">{formatXof(r.net_xof)}</b>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
