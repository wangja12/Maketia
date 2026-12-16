// Assistant IA de la page de vente : répond aux questions des visiteurs à partir de la fiche du produit,
// puis passe la main au créateur sur WhatsApp. Activé par le créateur, compté dans ses actions IA du mois.
import { one } from "@/lib/db/index.ts";
import { fail, json } from "@/lib/http.ts";
import { answerFromFacts, GenerationError, withAiMeter } from "@/lib/services/ai.ts";
import { loadFacts } from "@/lib/services/facts.ts";
import { clientIp, overLimit } from "@/lib/services/ratelimit.ts";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { productId?: string; question?: string; history?: { q: string; a: string }[] } | null;
  const question = String(body?.question ?? "").trim();
  if (!body?.productId || question.length < 2) return fail("Pose ta question.");
  if (await overLimit("vendeur", clientIp(req.headers), 15, 60)) return fail("Tu as posé beaucoup de questions. Écris directement au créateur.", 429);
  const p = await one<{ id: string; creator_id: string; status: string; ai_seller: boolean }>`
    select id, creator_id, status, ai_seller from products where id::text = ${body.productId}`;
  if (!p || p.status !== "published" || !p.ai_seller) return fail("Assistant indisponible.", 404);
  // Plafond par page : quelqu'un qui change d'adresse IP ne peut pas épuiser les actions IA du créateur.
  if (await overLimit("vendeur-produit", p.id, 300, 24 * 60)) return json({ answer: "L'assistant a beaucoup répondu aujourd'hui. Écris directement au créateur.", handoff: true });
  try {
    const facts = await loadFacts(p.id);
    const history = Array.isArray(body.history) ? body.history.filter((h) => typeof h?.q === "string" && typeof h?.a === "string") : [];
    const res = await withAiMeter(p.creator_id, "vendeur", () => answerFromFacts({ role: "l'assistant de cette page de vente", facts, question, history }));
    return json(res);
  } catch (e) {
    if (e instanceof GenerationError) return json({ answer: "L'assistant n'est pas disponible pour le moment. Écris directement au créateur.", handoff: true });
    console.error("[vendeur]", e);
    return fail("Assistant indisponible.", 503);
  }
}
