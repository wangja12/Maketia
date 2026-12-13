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
  },
  required: ["headline", "subheadline", "problem", "promise", "benefits", "contents", "bonus", "guarantee", "faq", "cta"],
};

export class GenerationError extends Error {}

interface GeminiResponse {
  candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
  error?: { message?: string };
}

async function askGemini(prompt: string): Promise<{ text: string | null; blocked: boolean }> {
  const model = envOptional("GEMINI_MODEL") ?? "gemini-3.8-flash";
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "x-goog-api-key": env("GEMINI_API_KEY"), "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt() }] },
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: "application/json", responseJsonSchema: RESPONSE_SCHEMA, maxOutputTokens: 8192 },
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
