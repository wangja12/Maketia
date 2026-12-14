import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { one, q } from "@/lib/db/index.ts";
import { formatXof } from "@/lib/core/money.ts";
import { SiteFooter } from "@/components/SiteFooter.tsx";

export const revalidate = 300;

type Shop = { id: string; display_name: string | null; shop_slug: string; shop_intro: string | null };
type Item = { slug: string; title: string; price_xof: number; type: string; hero: string | null; subtitle: string | null };

async function load(slug: string) {
  const shop = await one<Shop>`select id, display_name, shop_slug, shop_intro from profiles where shop_slug = ${slug.toLowerCase()}`;
  if (!shop) return null;
  const items = await q<Item>`
    select p.slug, p.title, p.price_xof, p.type,
      (select v.design->>'heroImage' from page_variants v where v.product_id = p.id and v.status <> 'paused' and v.design ? 'heroImage' order by v.label limit 1) as hero,
      (select v.content->>'subheadline' from page_variants v where v.product_id = p.id and v.status <> 'paused' order by v.label limit 1) as subtitle
    from products p where p.creator_id = ${shop.id} and p.status = 'published' and not p.unlisted order by p.created_at desc limit 60`;
  return { shop, items };
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const data = await load(slug);
  if (!data) return { title: "Boutique introuvable", robots: { index: false } };
  const name = data.shop.display_name ?? data.shop.shop_slug;
  return {
    title: `Boutique de ${name}`,
    description: (data.shop.shop_intro ?? `Les produits de ${name}.`).slice(0, 160),
    alternates: { canonical: `/boutique/${data.shop.shop_slug}` },
  };
}

export default async function ShopPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = await load(slug);
  if (!data) return notFound();
  const { shop, items } = data;
  const name = shop.display_name ?? shop.shop_slug;
  return (
    <>
      <main className="container shop">
        <header className="shop-head">
          <span className="shop-mark" aria-hidden="true">{name.slice(0, 1).toUpperCase()}</span>
          <div>
            <h1>{name}</h1>
            {shop.shop_intro && <p className="shop-intro">{shop.shop_intro}</p>}
          </div>
        </header>
        {items.length === 0 ? (
          <p className="muted">Aucun produit en vente pour le moment.</p>
        ) : (
          <ul className="shop-grid">
            {items.map((it) => (
              <li key={it.slug}>
                <Link href={`/p/${it.slug}`} className="shop-card">
                  <span className="shop-img">
                    {it.hero && /^(https:\/\/|\/)/.test(it.hero) ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={it.hero} alt={it.title} loading="lazy" decoding="async" />
                    ) : (
                      <span className="shop-img-empty" aria-hidden="true">{it.title.slice(0, 1)}</span>
                    )}
                  </span>
                  <span className="shop-body">
                    <span className="shop-type small muted">{it.type === "course" ? "Formation" : "Produit à télécharger"}</span>
                    <b className="shop-title">{it.title}</b>
                    {it.subtitle && <span className="shop-sub small muted">{it.subtitle}</span>}
                    <span className="shop-price">{formatXof(it.price_xof)}</span>
                  </span>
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
