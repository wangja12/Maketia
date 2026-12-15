// llms.txt : un résumé du site pour les IA qui le lisent. Ne coûte rien ; ce n'est pas un argument de vente.
import { q } from "@/lib/db/index.ts";
import { siteUrl } from "@/lib/env.ts";

export const revalidate = 3600;

export async function GET() {
  const base = siteUrl();
  const products = await q<{ slug: string; title: string; price_xof: number; type: string }>`
    select p.slug, p.title, p.price_xof, p.type from products p join profiles c on c.id = p.creator_id
    where c.in_directory and p.status = 'published' and not p.unlisted order by p.updated_at desc limit 200`.catch(() => []);
  const lines = [
    "# Maketia",
    "",
    "> Maketia permet aux créateurs d'Afrique de l'Ouest de vendre des produits digitaux (e-books, formations, logiciels) payés en Mobile Money ou par carte. Commission de 10 % par vente, frais de paiement inclus, sans abonnement.",
    "",
    "## Pages",
    `- [Tarifs](${base}/tarifs) : commission et questions fréquentes`,
    `- [Découvrir](${base}/decouvrir) : produits des créateurs qui ont choisi la vitrine`,
    `- [Piloter avec ton IA](${base}/ia) : brancher Claude ou ChatGPT au compte d'un créateur (MCP)`,
    `- [Catalogue pour agents](${base}/api/catalogue) : les mêmes produits en JSON`,
    "",
  ];
  if (products.length) {
    lines.push("## Produits", "");
    for (const p of products) lines.push(`- [${p.title}](${base}/p/${p.slug}) : ${p.type === "course" ? "formation" : "fichier"}, ${p.price_xof} FCFA`);
  }
  return new Response(lines.join("\n") + "\n", { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
