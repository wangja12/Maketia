import "server-only";
import { one, q } from "../db/index.ts";
import { sampleLabel } from "../core/reviews.ts";
import type { PublicReview } from "@/components/page/PageRenderer.tsx";

/** Ce que la page de vente affiche en plus des textes : nom du créateur, extrait gratuit, avis vérifiés. */
export interface PageExtras {
  creatorName: string | null;
  sampleUrl: string | null;
  sampleLabel: string | null;
  reviews: PublicReview[];
}

export async function pageExtras(productId: string): Promise<PageExtras> {
  const [p, reviews] = await Promise.all([
    one<{ slug: string; display_name: string | null; sample_path: string | null; sample_filename: string | null; sample_size: string | number | null }>`
      select p.slug, pr.display_name, p.sample_path, p.sample_filename, p.sample_size
      from products p join profiles pr on pr.id = p.creator_id where p.id = ${productId}`,
    // Seuls les avis publiés de commandes encore payées (pas remboursées) sont montrés.
    q<{ display_name: string; rating: number; body: string; created_at: unknown }>`
      select r.display_name, r.rating, r.body, r.created_at
      from reviews r join orders o on o.id = r.order_id
      where r.product_id = ${productId} and r.status = 'published' and o.status = 'paid'
      order by r.created_at desc limit 30`,
  ]);
  return {
    creatorName: p?.display_name ?? null,
    sampleUrl: p?.sample_path ? `/api/extrait/${p.slug}` : null,
    sampleLabel: p?.sample_path ? sampleLabel(p.sample_filename, Number(p.sample_size ?? 0)) : null,
    reviews: reviews.map((r) => ({
      name: r.display_name,
      rating: Number(r.rating),
      body: r.body,
      date: new Date(String(r.created_at instanceof Date ? r.created_at.toISOString() : r.created_at)).toISOString(),
    })),
  };
}
