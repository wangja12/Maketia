// Vitrine Maketia : les produits des créateurs qui ont choisi d'y apparaître, classés par ventes réelles.
// Aucun produit d'exemple : tant que personne n'y est, la page le dit simplement.
import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter.tsx";
import { SiteHeader } from "@/components/landing/SiteHeader.tsx";
import { q } from "@/lib/db/index.ts";
import { formatXof } from "@/lib/core/money.ts";

export const metadata: Metadata = {
  title: "Découvrir des produits",
  description: "Formations, e-books et outils vendus par des créateurs sur Maketia, payables en Mobile Money.",
  alternates: { canonical: "/decouvrir" },
};
export const revalidate = 600;

export default async function Discover({ searchParams }: { searchParams: Promise<{ q?: string; type?: string }> }) {
  const sp = await searchParams;
  const term = (sp.q ?? "").trim().slice(0, 60);
  const like = term ? `%${term.replace(/[%_\\]/g, (c) => `\\${c}`)}%` : null;
  const type = sp.type === "formation" ? "course" : sp.type === "fichier" ? "file" : null;
  const rows = await q<{ slug: string; title: string; type: string; price_xof: number; creator: string | null; sales: number }>`
    select p.slug, p.title, p.type, p.price_xof, c.display_name as creator,
           (select count(*)::int from orders o where o.product_id = p.id and o.status = 'paid') as sales
    from products p join profiles c on c.id = p.creator_id
    where c.in_directory and p.status = 'published' and not p.unlisted
      and (${type}::text is null or p.type = ${type})
      and (${like}::text is null or p.title ilike ${like})
    order by sales desc, p.updated_at desc limit 60`.catch(() => []);
  return (
    <>
      <div className="header-wrap"><SiteHeader /></div>
      <main className="page-head-wrap">
        <header className="page-head">
          <h1>Découvrir</h1>
          <p>Des produits vendus par des créateurs sur Maketia, classés par ventes réelles.</p>
        </header>
        <form className="ds-search discover-search" role="search">
          <input type="search" name="q" defaultValue={term} placeholder="Rechercher un produit" aria-label="Rechercher un produit" />
        </form>
        <div className="ds-chips">
          <Link href="/decouvrir" className={!type ? "on" : undefined}>Tout</Link>
          <Link href="/decouvrir?type=formation" className={type === "course" ? "on" : undefined}>Formations</Link>
          <Link href="/decouvrir?type=fichier" className={type === "file" ? "on" : undefined}>Fichiers</Link>
        </div>
        {rows.length === 0 ? (
          <p className="ds-empty-line muted">{term || type ? "Aucun produit ne correspond." : "La vitrine s'ouvre avec les premiers créateurs qui choisissent d'y apparaître."}</p>
        ) : (
          <ul className="ds-list discover-list">
            {rows.map((r) => (
              <li key={r.slug}>
                <Link href={`/p/${r.slug}`} className="ds-row">
                  <span className="ds-thumb" aria-hidden>{r.title.slice(0, 1).toUpperCase()}</span>
                  <span className="ds-row-main"><b>{r.title}</b><span className="small muted">{r.type === "course" ? "Formation" : "Fichier"}{r.creator ? ` · ${r.creator}` : ""}</span></span>
                  <b className="ds-amount">{formatXof(r.price_xof)}</b>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
