import "server-only";
import { one } from "../db/index.ts";
import { productFacts } from "../core/facts.ts";
import { effectivePrice } from "../core/selling.ts";
import type { SalesPageContent } from "../core/salespage.ts";
import { loadBrief } from "./brief.ts";

/** Fiche de faits d'un produit, à partir de sa fiche, de son prix du moment et de sa page principale. */
export async function loadFacts(productId: string): Promise<string> {
  const p = await one<{ price_xof: number; sale_price_xof: number | null; sale_ends_at: Date | null; sale_renew_days: number | null; download_ttl_hours: number; download_max: number; content: unknown }>`
    select p.price_xof, p.sale_price_xof, p.sale_ends_at, p.sale_renew_days, p.download_ttl_hours, p.download_max,
           (select v.content from page_variants v where v.product_id = p.id and v.status in ('winner', 'active')
              order by (v.status = 'winner') desc, v.weight desc limit 1) as content
    from products p where p.id = ${productId}`;
  if (!p) throw new Error("Produit introuvable.");
  const brief = await loadBrief(productId);
  const sale = effectivePrice(p);
  return productFacts(brief, {
    priceXof: sale.price,
    compareAtXof: sale.compareAt,
    page: (p.content as Partial<SalesPageContent> | null) ?? null,
    downloads: { hours: p.download_ttl_hours, max: p.download_max },
  });
}
