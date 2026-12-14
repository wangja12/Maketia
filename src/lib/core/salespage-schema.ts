// Forme acceptée pour les textes d'une page de vente, qu'ils viennent de l'éditeur ou d'une IA (serveur MCP).
import { z } from "zod";

const line = z.string().max(600);
const qa = z.object({ q: line, a: z.string().max(1200) });

export const ContentSchema = z.object({
  headline: z.string().min(1).max(140),
  subheadline: z.string().max(400),
  problem: z.array(line).max(8),
  promise: z.string().max(600),
  benefits: z.array(line).max(10),
  contents: z.array(line).max(40),
  bonus: z.string().max(600).nullable(),
  guarantee: z.string().max(600),
  faq: z.array(qa).max(10),
  cta: z.string().min(1).max(80),
  before: z.array(line).max(6).optional(),
  after: z.array(line).max(6).optional(),
  objections: z.array(qa).max(8).optional(),
  forWho: z.array(line).max(6).optional(),
  notForWho: z.array(line).max(6).optional(),
  creatorName: z.string().max(80).optional(),
  creatorBio: z.string().max(1200).optional(),
});
