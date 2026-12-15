// Relevé de revenus public, vérifiable par son code. Montre seulement les totaux, jamais les acheteurs.
import { notFound } from "next/navigation";
import { FaCircleCheck } from "react-icons/fa6";
import { one } from "@/lib/db/index.ts";
import { formatXof } from "@/lib/core/money.ts";
import { isStatementCode, periodLabel } from "@/lib/core/statement.ts";
import { siteUrl } from "@/lib/env.ts";
import { Logo } from "@/components/landing/Art.tsx";
import { PrintButton } from "./PrintButton.tsx";

export const dynamic = "force-dynamic";
export const metadata = { title: "Relevé de revenus Maketia", robots: { index: false, follow: false } };

export default async function Statement({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!isStatementCode(code)) return notFound();
  const s = await one<{ name: string | null; email: string; period_start: string; period_end: string; sales: number; gross_xof: number; commission_xof: number; fees_xof: number; affiliates_xof: number; earned_xof: number; net_xof: number; created_at: Date | string }>`
    select p.display_name as name, p.email, r.period_start::text, r.period_end::text, r.sales, r.gross_xof, r.commission_xof, r.fees_xof, r.affiliates_xof, r.earned_xof, r.net_xof, r.created_at
    from revenue_statements r join profiles p on p.id = r.creator_id where r.code = ${code}`;
  if (!s) return notFound();
  const who = s.name?.trim() || s.email.replace(/^(.).*@/, "$1***@");
  return (
    <main className="container narrow statement">
      <p className="statement-head"><Logo href="/" size={22} /><PrintButton /></p>
      <section className="card">
        <p className="receipt-ok"><FaCircleCheck aria-hidden /> Relevé authentique, émis par Maketia</p>
        <h1>Relevé de revenus · {periodLabel(s.period_start, s.period_end)}</h1>
        <p>Vendeur : <b>{who}</b></p>
        <dl className="receipt-list">
          <dt>Ventes payées</dt><dd>{s.sales}</dd>
          <dt>Total encaissé</dt><dd>{formatXof(s.gross_xof)}</dd>
          <dt>Commission Maketia</dt><dd>− {formatXof(s.commission_xof)}</dd>
          {s.fees_xof > 0 && <><dt>Frais de paiement (Mobile Money)</dt><dd>− {formatXof(s.fees_xof)}</dd></>}
          {s.affiliates_xof > 0 && <><dt>Part des affiliés</dt><dd>− {formatXof(s.affiliates_xof)}</dd></>}
          {s.earned_xof > 0 && <><dt>Commissions d'affiliation gagnées</dt><dd>+ {formatXof(s.earned_xof)}</dd></>}
          <dt><b>Revenu net</b></dt><dd><b>{formatXof(s.net_xof)}</b></dd>
        </dl>
        <p className="small muted">
          Code de vérification : <b>{code}</b>. Pour vérifier, ouvre {siteUrl().replace(/^https?:\/\//, "")}/releve/{code}.
          Émis le {new Date(s.created_at).toLocaleDateString("fr-FR", { dateStyle: "long", timeZone: "Africa/Abidjan" })}, à partir des seuls paiements confirmés par l'opérateur.
          Montants en francs CFA.
        </p>
      </section>
    </main>
  );
}
