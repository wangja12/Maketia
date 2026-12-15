import "server-only";
// Écriture des pages de vente par l'IA de Maketia, une par angle, mises en test à parts égales.

import { one, q } from "../db/index.ts";
import { evenWeights } from "../core/abtest.ts";
import { designFromTemplate, pickTemplate } from "../core/design.ts";
import type { Angle, SalesPageContent } from "../core/salespage.ts";
import { generateSalesPage, withAiMeter } from "./ai.ts";
import { loadBrief } from "./brief.ts";

/** Angles écrits d'office à la création d'un produit : problème, transformation, démonstration. */
export const DEFAULT_ANGLES: Angle[] = ["pain", "gain", "demo"];

/**
 * Écrit une page par angle et la met en test ; les pages déjà en test passent en pause (rien n'est supprimé).
 * Lève GenerationError si l'IA échoue.
 */
export async function writePages(productId: string, angles: Angle[]): Promise<void> {
  const brief = await loadBrief(productId);
  const owner = await one<{ creator_id: string }>`select creator_id from products where id = ${productId}`;
  if (!owner) throw new Error("Produit introuvable.");
  const pages: SalesPageContent[] = await withAiMeter(owner.creator_id, "pages", () => Promise.all(angles.map((a) => generateSalesPage(brief, a))));

  await q`update page_variants set status = 'paused', weight = 0 where product_id = ${productId} and status in ('active', 'winner')`;
  const existing = await q<{ label: string }>`select label from page_variants where product_id = ${productId}`;
  const used = new Set(existing.map((v) => v.label));
  const weights = evenWeights(angles.length);
  const salt = Math.floor(Math.random() * 1000);
  for (const [i, angle] of angles.entries()) {
    // Nouvelle page : longueur choisie selon le prix (le créateur peut la changer dans l'éditeur).
    const design = { ...designFromTemplate(pickTemplate(angle, salt + i)), length: "auto" as const };
    let label = String.fromCharCode(65 + i);
    for (let c = 65; used.has(label) && c < 91; c++) label = String.fromCharCode(c);
    used.add(label);
    const status = angles.length === 1 ? "winner" : "active";
    await q`
      insert into page_variants (product_id, label, angle, content, design, status, weight, ai_written)
      values (${productId}, ${label}, ${angle}, ${JSON.stringify(pages[i])}::jsonb, ${JSON.stringify(design)}::jsonb, ${status}, ${weights[i]}, true)`;
  }
}
