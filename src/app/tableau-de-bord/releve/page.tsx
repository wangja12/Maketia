// Relevés de revenus vérifiables : à montrer à une banque, à un partenaire ou au fisc.
import Link from "next/link";
import { currentUser } from "@/lib/auth/index.ts";
import { q } from "@/lib/db/index.ts";
import { formatXof } from "@/lib/core/money.ts";
import { periodLabel } from "@/lib/core/statement.ts";
import { createStatement } from "./actions.ts";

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

export default async function Statements() {
  const user = (await currentUser())!;
  const rows = await q<{ code: string; period_start: string; period_end: string; net_xof: number; sales: number; created_at: Date | string }>`
    select code, period_start::text, period_end::text, net_xof, sales, created_at from revenue_statements
    where creator_id = ${user.id} order by created_at desc limit 30`;
  return (
    <>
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
