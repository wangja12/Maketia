import Link from "next/link";
import { FaMagnifyingGlass, FaPlus } from "react-icons/fa6";
import { currentUser } from "@/lib/auth/index.ts";
import { q } from "@/lib/db/index.ts";
import { ProductRow } from "../HomeView.tsx";

export const metadata = { title: "Produits" };

const FILTERS = [
  { key: undefined, label: "Tout" },
  { key: "brouillon", label: "Brouillon" },
  { key: "publie", label: "Publié" },
  { key: "archive", label: "Archivé" },
];

export default async function Products({ searchParams }: { searchParams: Promise<{ statut?: string; q?: string }> }) {
  const user = (await currentUser())!;
  const sp = await searchParams;
  const status = sp.statut === "brouillon" ? "draft" : sp.statut === "publie" ? "published" : sp.statut === "archive" ? "archived" : null;
  const term = (sp.q ?? "").trim().slice(0, 80);
  const like = term ? `%${term.replace(/[%_\\]/g, (c) => `\\${c}`)}%` : null;
  const rows = await q<{ id: string; title: string; status: string; price_xof: number; sales: number }>`
    select p.id, p.title, p.status, p.price_xof,
           (select count(*)::int from orders o where o.product_id = p.id and o.status = 'paid') as sales
    from products p
    where p.creator_id = ${user.id}
      and ((${status}::text is null and p.status <> 'archived') or p.status = ${status})
      and (${like}::text is null or p.title ilike ${like})
    order by p.created_at desc`;
  const href = (key?: string) => {
    const u = new URLSearchParams();
    if (key) u.set("statut", key);
    if (term) u.set("q", term);
    const s = u.toString();
    return s ? `?${s}` : "?";
  };
  return (
    <>
      <div className="ds-head">
        <h1 className="ds-h1">Produits</h1>
        <Link href="/tableau-de-bord/produits/nouveau" className="button ds-head-btn"><FaPlus aria-hidden /> Ajouter un produit</Link>
      </div>
      <form className="ds-search" role="search">
        <FaMagnifyingGlass aria-hidden />
        <input type="search" name="q" defaultValue={term} placeholder="Rechercher" aria-label="Rechercher un produit" />
        {sp.statut && <input type="hidden" name="statut" value={sp.statut} />}
      </form>
      <div className="ds-chips">
        {FILTERS.map((f) => (
          <Link key={f.label} href={href(f.key)} className={sp.statut === f.key ? "on" : undefined} aria-current={sp.statut === f.key ? "true" : undefined}>
            {f.label}
          </Link>
        ))}
      </div>
      {rows.length === 0 ? (
        <p className="ds-empty-line muted">{term || status ? "Aucun produit ne correspond." : "Tu n'as pas encore de produit."}</p>
      ) : (
        <ul className="ds-list">
          {rows.map((p) => <ProductRow key={p.id} p={{ id: p.id, title: p.title, status: p.status, price: p.price_xof, sales: p.sales }} />)}
        </ul>
      )}
    </>
  );
}
