// Fiche de faits d'un produit (tests/facts.test.ts) : ce que l'assistant IA de la page et les IA externes peuvent dire.
// Elle ne reprend que ce que le créateur a écrit lui-même (fiche, page, FAQ) et des faits du système (prix, type).
import { formatXof } from "./money.ts";
import type { ProductBrief, SalesPageContent } from "./salespage.ts";

export function productFacts(b: ProductBrief, o: { priceXof: number; compareAtXof?: number | null; page?: Partial<SalesPageContent> | null; downloads?: { hours: number; max: number } | null }): string {
  const lines: string[] = [];
  lines.push(`Produit : ${b.title}`);
  lines.push(`Type : ${b.type === "course" ? "formation en ligne, en leçons" : "fichier à télécharger"}`);
  lines.push(`Prix : ${formatXof(o.priceXof)}${o.compareAtXof && o.compareAtXof > o.priceXof ? ` (au lieu de ${formatXof(o.compareAtXof)}, prix promo en cours)` : ""}`);
  lines.push("Paiement : Mobile Money (Wave, Orange Money, MTN, Moov) ou carte bancaire.");
  lines.push("Accès : il s'ouvre sur la page juste après le paiement, et l'acheteur le retrouve ensuite dans Mes achats.");
  if (o.downloads && b.type === "file") lines.push(`Téléchargements : ${o.downloads.max} fois au plus, chaque lien reste valable ${o.downloads.hours} h et se renouvelle depuis la page d'accès.`);
  if (b.audience) lines.push(`Pour qui : ${b.audience}`);
  if (b.problem) lines.push(`Problème réglé : ${b.problem}`);
  if (b.result) lines.push(`Résultat visé : ${b.result}`);
  if (b.bonus) lines.push(`Bonus : ${b.bonus}`);
  if (b.platforms?.length) lines.push(`Appareils : ${b.platforms.join(", ")}`);
  if (b.appNotes) lines.push(`Fonctions de l'application : ${b.appNotes}`);
  if (b.outline?.length) lines.push(`Contenu : ${b.outline.join(" ; ")}`);
  const p = o.page;
  if (p?.contents?.length) lines.push(`Ce qu'il y a dedans : ${p.contents.join(" ; ")}`);
  if (p?.forWho?.length) lines.push(`C'est pour : ${p.forWho.join(" ; ")}`);
  if (p?.notForWho?.length) lines.push(`Ce n'est pas pour : ${p.notForWho.join(" ; ")}`);
  if (p?.guarantee) lines.push(`Garantie annoncée par le créateur : ${p.guarantee}`);
  for (const f of p?.faq ?? []) lines.push(`Question fréquente : ${f.q} Réponse du créateur : ${f.a}`);
  return lines.join("\n");
}
