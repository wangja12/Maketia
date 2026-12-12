import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { envOptional } from "../env.ts";
import {
  auditContent,
  systemPrompt,
  userPrompt,
  validateShape,
  type Angle,
  type ProductBrief,
  type SalesPageContent,
} from "../core/salespage.ts";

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

export class GenerationError extends Error {}

let client: Anthropic | null = null;
function anthropic(): Anthropic {
  // Créé à la première utilisation : la clé API n'est lue qu'au moment de générer une page.
  client ??= new Anthropic();
  return client;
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
  const model = envOptional("ANTHROPIC_MODEL") ?? "claude-sonnet-5-5";
  let prompt = userPrompt(brief, angle, opts.hookOnly);
  if (opts.current) prompt += `\n\nPage actuelle (JSON) :\n${JSON.stringify(opts.current)}`;

  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await anthropic().messages.parse({
      model,
      max_tokens: 8000,
      system: systemPrompt(),
      messages: [{ role: "user", content: prompt }],
      output_config: { format: zodOutputFormat(SalesPageSchema) },
    });
    if (response.stop_reason === "refusal") {
      throw new GenerationError("L'IA a refusé d'écrire cette page. Reformule la description du produit.");
    }
    const page = response.parsed_output as SalesPageContent | null;
    if (!page) continue;
    const problems = [...validateShape(page), ...auditContent(page)];
    if (problems.length === 0) return page;
    prompt += `\n\nLa version précédente posait ces problèmes, corrige-les : ${problems.join(" ; ")}.`;
  }
  throw new GenerationError("La page générée ne respecte pas les règles (témoignage ou chiffre inventé). Réessaie.");
}
