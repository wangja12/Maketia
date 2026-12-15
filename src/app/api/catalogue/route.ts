// Catalogue lisible par les agents IA : produits de la vitrine (créateurs d'accord), prix du moment et page de paiement.
// L'achat se fait toujours sur la page Maketia du produit, par l'acheteur lui-même.
import { q } from "@/lib/db/index.ts";
import { siteUrl } from "@/lib/env.ts";
import { effectivePrice } from "@/lib/core/selling.ts";

export const revalidate = 600;

export async function GET() {
  const base = siteUrl();
  const rows = await q<{ slug: string; title: string; type: string; price_xof: number; sale_price_xof: number | null; sale_ends_at: Date | null; sale_renew_days: number | null; creator: string | null; sales: number }>`
    select p.slug, p.title, p.type, p.price_xof, p.sale_price_xof, p.sale_ends_at, p.sale_renew_days, c.display_name as creator,
           (select count(*)::int from orders o where o.product_id = p.id and o.status = 'paid') as sales
    from products p join profiles c on c.id = p.creator_id
    where c.in_directory and p.status = 'published' and not p.unlisted
    order by sales desc, p.updated_at desc limit 500`.catch(() => []);
  return Response.json(
    {
      source: "Maketia",
      currency: "XOF",
      payment: "Mobile Money (Wave, Orange Money, MTN, Moov) ou carte, sur la page du produit",
      products: rows.map((r) => {
        const sale = effectivePrice(r);
        return {
          name: r.title,
          kind: r.type === "course" ? "formation" : "fichier",
          seller: r.creator,
          price: sale.price,
          regular_price: sale.compareAt ?? r.price_xof,
          paid_sales: r.sales,
          url: `${base}/p/${r.slug}`,
        };
      }),
    },
    { headers: { "Cache-Control": "public, max-age=600" } },
  );
}
