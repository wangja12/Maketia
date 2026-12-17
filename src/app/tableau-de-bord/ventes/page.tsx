import { currentUser } from "@/lib/auth/index.ts";
import { q } from "@/lib/db/index.ts";
import { FaShieldHalved } from "react-icons/fa6";
import { formatXof } from "@/lib/core/money.ts";
import { receiptUrl } from "@/lib/services/receipts.ts";
import { waLink } from "@/lib/core/whatsapp.ts";

export const metadata = { title: "Ventes" };

export default async function Sales({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  const user = (await currentUser())!;
  const sp = await searchParams;
  const days = sp.periode === "7" ? 7 : sp.periode === "90" ? 90 : 30;
  const since = new Date(Date.now() - days * 86_400_000).toISOString();
  const rows = await q<{ id: string; buyer_phone: string | null; reference: string; title: string; buyer_email: string; buyer_name: string | null; amount_xof: number; commission_xof: number | null; payment_fee_xof: number | null; paid_at: Date | string; source: string | null; answers: Record<string, string> | null }>`
    select o.id, o.buyer_phone, o.reference, p.title, o.buyer_email, o.buyer_name, o.amount_xof, o.commission_xof, o.payment_fee_xof, o.paid_at, o.source, o.answers
    from orders o join products p on p.id = o.product_id
    where o.creator_id = ${user.id} and o.status = 'paid' and o.paid_at >= ${since}
    order by o.paid_at desc limit 200`;
  const receipts = await Promise.all(rows.map((r) => receiptUrl(r.id).catch(() => null)));
  const total = rows.reduce((s, r) => s + r.amount_xof, 0);
  const share = rows.reduce((s, r) => s + r.amount_xof - (r.commission_xof ?? 0) - (r.payment_fee_xof ?? 0), 0);
  return (
    <>
      <h1 className="ds-h1">Ventes</h1>
      <p className="ds-warn"><FaShieldHalved aria-hidden /><span>Ne livre jamais sur une capture d'écran Wave ou Orange Money : elles se truquent en quelques secondes. Une vente est payée seulement si elle apparaît ici, confirmée par l'opérateur.</span></p>
      <div className="ds-chips">
        {[7, 30, 90].map((d) => <a key={d} href={`?periode=${d}`} className={days === d ? "on" : undefined}>{d} jours</a>)}
        <a href={`/tableau-de-bord/ventes/export?annee=${new Date().getUTCFullYear()}`}>Exporter l'année (Excel)</a>
        <a href="/tableau-de-bord/releve">Gains et retraits</a>
      </div>
      <div className="ds-stats ds-stats-3">
        <div className="ds-stat"><span>Ventes</span><b>{rows.length}</b></div>
        <div className="ds-stat"><span>Chiffre d'affaires</span><b>{formatXof(total)}</b></div>
        <div className="ds-stat"><span>Ta part</span><b>{formatXof(share)}</b></div>
      </div>
      {rows.length === 0 ? (
        <p className="ds-empty-line muted">Aucune vente sur cette période. Partage le lien de ta page sur WhatsApp, TikTok ou Facebook.</p>
      ) : (
        <ul className="ds-list">
          {rows.map((r, i) => (
            <li key={r.reference} className="ds-row ds-row-static">
              <span className="ds-row-main">
                <b>{r.buyer_name || r.buyer_email}</b>
                <span className="small muted">
                  {r.title} · {new Date(r.paid_at).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Africa/Abidjan" })}
                  {r.source ? ` · ${r.source}` : ""}
                </span>
                {r.buyer_name && <span className="small muted">{r.buyer_email}</span>}
                {r.answers && <span className="small">{Object.entries(r.answers).map(([k, v]) => `${k} : ${v}`).join(" · ")}</span>}
                <span className="small ds-links">
                  {receipts[i] && <a href={receipts[i]!} target="_blank" rel="noreferrer">Reçu vérifié</a>}
                  {r.buyer_phone && (
                    <a href={waLink(`Bonjour${r.buyer_name ? " " + r.buyer_name : ""}, merci pour ton achat de « ${r.title} ». Ton accès est dans l'e-mail de Maketia. Je reste disponible si tu as une question.`, r.buyer_phone)} target="_blank" rel="noreferrer">Écrire sur WhatsApp</a>
                  )}
                  <a href={`/tableau-de-bord/ventes/${r.id}`}>Journal d'accès</a>
                </span>
              </span>
              <b className="ds-amount">{formatXof(r.amount_xof)}</b>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
