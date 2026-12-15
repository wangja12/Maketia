import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/env.ts";
import { q } from "@/lib/db/index.ts";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const pages: MetadataRoute.Sitemap = [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/tarifs`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/ia`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${base}/ressources`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${base}/decouvrir`, changeFrequency: "daily", priority: 0.7 },
    { url: `${base}/astuces`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${base}/regles-logiciels`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/inscription`, changeFrequency: "yearly", priority: 0.6 },
    { url: `${base}/connexion`, changeFrequency: "yearly", priority: 0.5 },
    { url: `${base}/mentions-legales`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${base}/confidentialite`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${base}/conditions`, changeFrequency: "yearly", priority: 0.2 },
  ];
  // Les pages de vente publiées des créateurs.
  try {
    const products = await q<{ slug: string; updated_at: string | Date }>`
      select slug, updated_at from products where status = 'published' and not unlisted order by updated_at desc limit 5000`;
    for (const p of products) pages.push({ url: `${base}/p/${p.slug}`, lastModified: new Date(p.updated_at), changeFrequency: "weekly", priority: 0.6 });
  } catch (e) {
    console.error("[sitemap]", e);
  }
  try {
    const shops = await q<{ shop_slug: string }>`
      select distinct c.shop_slug from profiles c join products p on p.creator_id = c.id
      where c.shop_slug is not null and p.status = 'published' and not p.unlisted limit 5000`;
    for (const s of shops) pages.push({ url: `${base}/boutique/${s.shop_slug}`, changeFrequency: "weekly", priority: 0.5 });
  } catch (e) {
    console.error("[sitemap] boutiques", e);
  }
  return pages;
}
