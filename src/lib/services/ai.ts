import "server-only";
import { z } from "zod";
import { env, envOptional } from "../env.ts";
import {
  auditContent,
  systemPrompt,
  userPrompt,
  validateShape,
  type Angle,
  type ProductBrief,
  type SalesPageContent,
} from "../core/salespage.ts";

// Les pages de vente sont écrites par l'API Gemini de Google (clé créée dans Google AI Studio).

const SalesPageSchema = z.object({
  headline: z.string(),
  subheadline: z.string(),
  problem: z.array(z.string()),
  promise: z.string(),
  benefits: z.array(z.string()),
  contents: z.array(z.string()),
  bonus: z.string().nullable(),
  guarantee: z.string(),
  faq: z.array(z.object({ q: z.string(), a: z.string() })),
  cta: z.string(),
  before: z.array(z.string()).optional(),
  after: z.array(z.string()).optional(),
  objections: z.array(z.object({ q: z.string(), a: z.string() })).optional(),
  forWho: z.array(z.string()).optional(),
  notForWho: z.array(z.string()).optional(),
});

const str = { type: "string" };
const strList = { type: "array", items: str };
/** Schéma JSON envoyé à Gemini pour imposer la forme de la réponse. */
const RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    headline: str,
    subheadline: str,
    problem: strList,
    promise: str,
    benefits: strList,
    contents: strList,
    bonus: { type: ["string", "null"] },
    guarantee: str,
    faq: { type: "array", items: { type: "object", properties: { q: str, a: str }, required: ["q", "a"] } },
    cta: str,
    before: strList,
    after: strList,
    objections: { type: "array", items: { type: "object", properties: { q: str, a: str }, required: ["q", "a"] } },
    forWho: strList,
    notForWho: strList,
  },
  required: ["headline", "subheadline", "problem", "promise", "benefits", "contents", "bonus", "guarantee", "faq", "cta", "before", "after", "objections"],
};

export class GenerationError extends Error {}

interface GeminiResponse {
  candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
  error?: { message?: string };
}

async function askGemini(prompt: string, schema: object = RESPONSE_SCHEMA): Promise<{ text: string | null; blocked: boolean }> {
  const model = envOptional("GEMINI_MODEL") ?? "gemini-3.8-flash";
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "x-goog-api-key": env("GEMINI_API_KEY"), "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt() }] },
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: "application/json", responseJsonSchema: schema, maxOutputTokens: 8192 },
    }),
    cache: "no-store",
  });
  const json = (await res.json().catch(() => null)) as GeminiResponse | null;
  if (!res.ok) throw new GenerationError(`L'IA ne répond pas pour le moment (${json?.error?.message ?? res.status}). Réessaie dans un instant.`);
  const candidate = json?.candidates?.[0];
  const blocked = !!json?.promptFeedback?.blockReason || candidate?.finishReason === "SAFETY";
  const text = candidate?.content?.parts?.map((p) => p.text ?? "").join("") || null;
  return { text, blocked };
}

/**
 * Écrit une page de vente pour un angle donné.
 * Le résultat est vérifié : forme complète, et aucun témoignage ni chiffre inventé.
 */
export async function generateSalesPage(
  brief: ProductBrief,
  angle: Angle,
  opts: { hookOnly?: boolean; current?: SalesPageContent } = {},
): Promise<SalesPageContent> {
  let prompt = userPrompt(brief, angle, opts.hookOnly);
  if (opts.current) prompt += `\n\nPage actuelle (JSON) :\n${JSON.stringify(opts.current)}`;

  for (let attempt = 0; attempt < 2; attempt++) {
    const { text, blocked } = await askGemini(prompt);
    if (blocked) throw new GenerationError("L'IA a refusé d'écrire cette page. Reformule la description du produit.");
    if (!text) continue;
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      continue;
    }
    const check = SalesPageSchema.safeParse(parsed);
    if (!check.success) continue;
    const page = check.data as SalesPageContent;
    const problems = [...validateShape(page), ...auditContent(page)];
    if (problems.length === 0) return page;
    prompt += `\n\nLa version précédente posait ces problèmes, corrige-les : ${problems.join(" ; ")}.`;
  }
  throw new GenerationError("La page générée ne respecte pas les règles (témoignage ou chiffre inventé). Réessaie.");
}

/** Réécrit un seul texte de la page (un bloc), selon la consigne du créateur. */
export async function rewriteText(
  brief: ProductBrief,
  angle: Angle,
  label: string,
  current: string,
  instruction: string,
): Promise<string> {
  const prompt = [
    userPrompt(brief, angle).split("\n").slice(0, -1).join("\n"),
    `Réécris uniquement ce texte de la page (${label}) : « ${current} »`,
    `Consigne du créateur : ${instruction || "rends-le plus fort et plus clair, même longueur environ."}`,
    "Réponds avec le nouveau texte seul.",
  ].join("\n");
  const schema = { type: "object", properties: { text: { type: "string" } }, required: ["text"] };
  for (let attempt = 0; attempt < 2; attempt++) {
    const { text, blocked } = await askGemini(prompt, schema);
    if (blocked) throw new GenerationError("L'IA a refusé cette consigne. Reformule-la.");
    let raw: unknown = null;
    try {
      raw = JSON.parse(text ?? "null");
    } catch {
      continue;
    }
    const parsed = z.object({ text: z.string().min(1).max(600) }).safeParse(raw);
    if (!parsed.success) continue;
    const t = parsed.data.text.trim();
    const page = { headline: t, subheadline: "", problem: [], promise: "", benefits: [], contents: [], bonus: null, guarantee: "", faq: [], cta: "" };
    if (auditContent(page).length === 0) return t;
  }
  throw new GenerationError("Le texte proposé contenait un témoignage ou un chiffre inventé. Réessaie avec une autre consigne.");
}

export interface OfferIdeas {
  /** Ce qui reste difficile pour l'acheteur une fois le produit en main. */
  remainingPain: string;
  bump: { title: string; pitch: string; priceXof: number };
  upsell: { title: string; pitch: string; priceXof: number };
}

/**
 * Propose un petit ajout au panier (bump) et une offre après achat (upsell),
 * à partir de la douleur qui reste une fois le produit acheté. Le créateur valide avant toute mise en ligne.
 */
export async function suggestOffers(brief: ProductBrief): Promise<OfferIdeas> {
  const prompt = [
    userPrompt(brief, "pain").split("\n").slice(0, -2).join("\n"),
    "L'acheteur a acheté ce produit. Quelle difficulté lui reste-t-il juste après, pour obtenir vraiment le résultat ?",
    "Propose : 1) un petit complément à cocher au moment du paiement (bump), qui enlève une friction immédiate, prix entre 15 % et 40 % du produit ;",
    "2) une offre proposée juste après le paiement (upsell), qui règle la difficulté suivante, prix entre 1 et 3 fois le produit.",
    "Chaque offre : un titre court et une phrase de présentation. Prix en FCFA, arrondis à 500. N'invente ni témoignage ni chiffre de résultat.",
  ].join("\n");
  const offer = { type: "object", properties: { title: str, pitch: str, priceXof: { type: "integer" } }, required: ["title", "pitch", "priceXof"] };
  const schema = { type: "object", properties: { remainingPain: str, bump: offer, upsell: offer }, required: ["remainingPain", "bump", "upsell"] };
  const zOffer = z.object({ title: z.string().min(2).max(90), pitch: z.string().min(2).max(300), priceXof: z.number().int().min(100).max(5_000_000) });
  const zIdeas = z.object({ remainingPain: z.string().min(2).max(400), bump: zOffer, upsell: zOffer });
  for (let attempt = 0; attempt < 2; attempt++) {
    const { text, blocked } = await askGemini(prompt, schema);
    if (blocked) throw new GenerationError("L'IA a refusé de proposer des offres pour ce produit.");
    let raw: unknown = null;
    try {
      raw = JSON.parse(text ?? "null");
    } catch {
      continue;
    }
    const parsed = zIdeas.safeParse(raw);
    if (parsed.success) return parsed.data;
  }
  throw new GenerationError("L'IA n'a pas pu proposer d'offres. Réessaie.");
}
