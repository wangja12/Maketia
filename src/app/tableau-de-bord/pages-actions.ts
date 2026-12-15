"use server";
// Actions de l'éditeur visuel : enregistrer une page, réécrire un bloc avec l'IA, proposer et valider les offres.

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { currentUser } from "@/lib/auth/index.ts";
import { one, q } from "@/lib/db/index.ts";
import { auditContent, validateShape, type Angle, type SalesPageContent } from "@/lib/core/salespage.ts";
import { parseDesign } from "@/lib/core/design.ts";
import { ContentSchema } from "@/lib/core/salespage-schema.ts";
import { GenerationError, rewriteText, suggestOffers, withAiMeter, type OfferIdeas } from "@/lib/services/ai.ts";
import { loadBrief } from "@/lib/services/brief.ts";


async function ownVariant(productId: string, variantId: string) {
  const user = await currentUser();
  if (!user) throw new Error("Connecte-toi d'abord.");
  const creatorId = user.id;
  const row = await one<{ angle: Angle }>`
    select v.angle from page_variants v join products p on p.id = v.product_id
    where v.id = ${variantId} and v.product_id = ${productId} and p.creator_id = ${user.id}`;
  if (!row) throw new Error("Page introuvable.");
  return { ...row, creatorId };
}

export async function saveVariantPage(input: { productId: string; variantId: string; content: unknown; design: unknown }): Promise<{ ok: true } | { ok: false; error: string }> {
  const { angle } = await ownVariant(input.productId, input.variantId);
  const parsed = ContentSchema.safeParse(input.content);
  if (!parsed.success) return { ok: false, error: "Un texte est vide ou trop long." };
  const content = parsed.data as SalesPageContent;
  // Lignes vides laissées dans l'éditeur (« pour qui », « pas pour qui ») : retirées.
  if (content.forWho) content.forWho = content.forWho.map((v) => v.trim()).filter(Boolean);
  if (content.notForWho) content.notForWho = content.notForWho.map((v) => v.trim()).filter(Boolean);
  if (content.creatorName !== undefined) content.creatorName = content.creatorName.trim();
  if (content.creatorBio !== undefined) content.creatorBio = content.creatorBio.trim();
  const issues = [...validateShape(content), ...auditContent(content)];
  if (issues.length) return { ok: false, error: `À corriger avant d'enregistrer : ${issues.join(", ")}.` };
  const design = parseDesign(input.design, angle);
  await q`
    update page_variants set content = ${JSON.stringify(content)}::jsonb, design = ${JSON.stringify(design)}::jsonb
    where id = ${input.variantId} and product_id = ${input.productId}`;
  revalidatePath(`/tableau-de-bord/produits/${input.productId}`);
  return { ok: true };
}

export async function rewriteBlock(input: { productId: string; variantId: string; label: string; current: string; instruction: string }): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  const { angle, creatorId } = await ownVariant(input.productId, input.variantId);
  try {
    const brief = await loadBrief(input.productId);
    const text = await withAiMeter(creatorId, "reecriture", () =>
      rewriteText(brief, angle, input.label.slice(0, 60), input.current.slice(0, 800), input.instruction.slice(0, 300)));
    return { ok: true, text };
  } catch (e) {
    if (e instanceof GenerationError) return { ok: false, error: e.message };
    throw e;
  }
}

async function ownProduct(productId: string) {
  const user = await currentUser();
  if (!user) throw new Error("Connecte-toi d'abord.");
  const row = await one`select id from products where id = ${productId} and creator_id = ${user.id}`;
  if (!row) throw new Error("Produit introuvable.");
  return user.id;
}

export async function proposeOffers(productId: string): Promise<{ ok: true; ideas: OfferIdeas } | { ok: false; error: string }> {
  const creatorId = await ownProduct(productId);
  try {
    const brief = await loadBrief(productId);
    return { ok: true, ideas: await withAiMeter(creatorId, "offres", () => suggestOffers(brief)) };
  } catch (e) {
    if (e instanceof GenerationError) return { ok: false, error: e.message };
    throw e;
  }
}

const OfferSchema = z.object({ title: z.string().min(2).max(90), pitch: z.string().max(300), priceXof: z.number().int().min(100).max(5_000_000) });

/** Le créateur valide les offres (éventuellement modifiées) : rien n'est mis en ligne sans ce clic. */
export async function acceptOffers(input: {
  productId: string;
  remainingPain: string;
  bump: unknown;
  upsell: unknown;
  upsellProductId?: string | null;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  await ownProduct(input.productId);
  // Le produit livré par l'offre après achat doit appartenir au même créateur et être un autre produit.
  let upsellProductId: string | null = null;
  if (input.upsellProductId) {
    const user = await currentUser();
    const row = await one<{ id: string }>`
      select id from products where id::text = ${input.upsellProductId} and creator_id = ${user!.id} and id <> ${input.productId}`;
    if (!row) return { ok: false, error: "Le produit choisi pour l'offre après achat est introuvable." };
    upsellProductId = row.id;
  }
  const bump = OfferSchema.nullable().safeParse(input.bump);
  const upsell = OfferSchema.nullable().safeParse(input.upsell);
  if (!bump.success || !upsell.success) return { ok: false, error: "Vérifie les titres et les prix des offres." };
  await q`
    update products set
      bump_title = ${bump.data?.title ?? null},
      bump_description = ${bump.data?.pitch ?? null},
      bump_price_xof = ${bump.data?.priceXof ?? null},
      upsell_title = ${upsell.data?.title ?? null},
      upsell_description = ${upsell.data?.pitch ?? null},
      upsell_price_xof = ${upsell.data?.priceXof ?? null},
      upsell_product_id = ${upsell.data ? upsellProductId : null},
      offer_pain = ${input.remainingPain.slice(0, 400) || null},
      updated_at = now()
    where id = ${input.productId}`;
  revalidatePath(`/tableau-de-bord/produits/${input.productId}`);
  return { ok: true };
}

/** Retire le code sur mesure d'une page : elle s'affiche de nouveau avec son modèle et ses textes. */
export async function removeCustomCode(fd: FormData): Promise<void> {
  const productId = String(fd.get("product_id") ?? "");
  const variantId = String(fd.get("variant_id") ?? "");
  await ownVariant(productId, variantId);
  await q`update page_variants set custom_html = null where id = ${variantId} and product_id = ${productId}`;
  revalidatePath(`/tableau-de-bord/produits/${productId}`);
  revalidatePath(`/tableau-de-bord/produits/${productId}/pages/${variantId}`);
}
