// Journal d'accès d'une vente : quand l'acheteur a téléchargé ou suivi le produit, et depuis quel appareil.
// Sert de preuve si un acheteur dit n'avoir rien reçu.
import Link from "next/link";
import { notFound } from "next/navigation";
import { currentUser } from "@/lib/auth/index.ts";
import { one, q } from "@/lib/db/index.ts";
import { formatXof } from "@/lib/core/money.ts";
import { describeDevice } from "@/lib/core/device.ts";

export const metadata = { title: "Journal d'accès" };
export const dynamic = "force-dynamic";

const when = (d: Date | string) => new Date(d).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Africa/Abidjan" });

export default async function SaleLog({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return notFound();
  const user = (await currentUser())!;
  const sale = await one<{ id: string; title: string; amount_xof: number; paid_at: Date | string | null; buyer_email: string; buyer_name: string | null; reference: string }>`
    select o.id, p.title, o.amount_xof, o.paid_at, o.buyer_email, o.buyer_name, o.reference
    from orders o join products p on p.id = o.product_id
    where o.id = ${id} and o.creator_id = ${user.id} and o.status = 'paid'`;
  if (!sale) return notFound();
  const [downloads, lessons] = await Promise.all([
    q<{ created_at: Date | string; filename: string; user_agent: string | null }>`
      select d.created_at, f.filename, d.user_agent
      from download_events d join access_grants g on g.id = d.grant_id join product_files f on f.id = d.file_id
      where g.order_id = ${sale.id} order by d.created_at desc limit 100`,
    q<{ updated_at: Date | string; title: string; seconds_watched: number; completed_at: Date | string | null }>`
      select lp.updated_at, l.title, lp.seconds_watched, lp.completed_at
      from lesson_progress lp join access_grants g on g.id = lp.grant_id join lessons l on l.id = lp.lesson_id
      where g.order_id = ${sale.id} order by lp.updated_at desc limit 100`,
  ]);
  return (
    <>
      <p className="small"><Link href="/tableau-de-bord/ventes">← Ventes</Link></p>
      <h1 className="ds-h1">Journal d'accès</h1>
      <p className="muted ds-lead">{sale.title} · {formatXof(sale.amount_xof)} · payé le {sale.paid_at ? when(sale.paid_at) : "—"} · {sale.buyer_name || sale.buyer_email} · commande …{sale.reference.slice(-6)}</p>
      {downloads.length === 0 && lessons.length === 0 ? (
        <p className="ds-empty-line muted">L'acheteur n'a encore rien téléchargé ni ouvert.</p>
      ) : (
        <ul className="ds-list">
          {downloads.map((d, i) => (
            <li key={`d${i}`} className="ds-row ds-row-static">
              <span className="ds-row-main"><b>Téléchargé : {d.filename}</b><span className="small muted">{when(d.created_at)} · {describeDevice(d.user_agent)}</span></span>
            </li>
          ))}
          {lessons.map((l, i) => (
            <li key={`l${i}`} className="ds-row ds-row-static">
              <span className="ds-row-main"><b>Leçon : {l.title}</b><span className="small muted">{when(l.updated_at)} · {Math.round(l.seconds_watched / 60)} min suivies{l.completed_at ? " · terminée" : ""}</span></span>
            </li>
          ))}
        </ul>
      )}
      <p className="small muted">Garde ce journal si l'acheteur conteste : il montre ce qui a été reçu et quand.</p>
    </>
  );
}
