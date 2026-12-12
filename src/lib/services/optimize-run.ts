import "server-only";
import { adminClient } from "../supabase/admin.ts";
import { generateProposals, type Proposal } from "../core/optimizer.ts";
import { proposalAlert } from "../core/alerts.ts";
import { courseFastCompletion, productMetrics } from "./metrics.ts";
import { notifyCreator } from "./notify.ts";

/** Coupe les variantes perdantes ; si une seule reste, elle devient la gagnante et reçoit 100 % du trafic. */
export async function applyPause(productId: string, pauseIds: string[], leaderId: string): Promise<void> {
  const db = adminClient();
  await db.from("page_variants").update({ status: "paused", weight: 0 }).in("id", pauseIds).eq("product_id", productId);
  const { data: remaining } = await db.from("page_variants").select("id").eq("product_id", productId).eq("status", "active");
  if ((remaining ?? []).length === 1) {
    await db.from("page_variants").update({ status: "winner", weight: 100 }).eq("id", leaderId).eq("product_id", productId);
  }
}

/** Analyse tous les produits publiés, enregistre les propositions et applique celles qui peuvent l'être. */
export async function runOptimizer(): Promise<{ products: number; proposals: number; applied: number }> {
  const db = adminClient();
  const { data: products } = await db
    .from("products")
    .select("id, title, type, creator_id, autopilot, bump_price_xof, coaching_offer_url")
    .eq("status", "published");
  let created = 0;
  let applied = 0;
  for (const p of products ?? []) {
    const [metrics, { data: variants }, { count: discountCount }] = await Promise.all([
      productMetrics(p.id),
      db.from("page_variants").select("id, label, status").eq("product_id", p.id),
      db.from("proposals").select("id", { count: "exact", head: true }).eq("product_id", p.id).eq("kind", "recovery_discount").in("status", ["accepted", "applied"]),
    ]);
    const course = p.type === "course" ? { ...(await courseFastCompletion(p.id)), hasCoachingOffer: !!p.coaching_offer_url } : undefined;
    const proposals = generateProposals({
      productId: p.id,
      productTitle: p.title,
      variants: (variants ?? []).map((v) => {
        const s = metrics.byVariant.get(v.id);
        return { id: v.id, label: v.label, status: v.status, visitors: s?.visitors ?? 0, conversions: s?.paid ?? 0 };
      }),
      overall: metrics.overall,
      bumpPrice: p.bump_price_xof,
      hasRecoveryDiscount: (discountCount ?? 0) > 0,
      course,
    });
    for (const prop of proposals) {
      const result = await recordProposal(p.id, p.creator_id, prop, p.autopilot);
      if (result === "created") created++;
      if (result === "applied") {
        created++;
        applied++;
      }
    }
  }
  return { products: products?.length ?? 0, proposals: created, applied };
}

async function recordProposal(productId: string, creatorId: string, prop: Proposal, autopilot: boolean): Promise<"created" | "applied" | "duplicate"> {
  const db = adminClient();
  const auto = autopilot && prop.autoApplicable;
  const { data, error } = await db
    .from("proposals")
    .insert({
      product_id: productId,
      creator_id: creatorId,
      kind: prop.kind,
      message: prop.message,
      payload: prop.payload,
      dedupe_key: prop.dedupeKey,
      status: auto ? "applied" : "pending",
      decided_at: auto ? new Date().toISOString() : null,
    })
    .select("id")
    .single();
  if (error || !data) return "duplicate"; // une proposition identique attend déjà une réponse
  if (auto && prop.kind === "pause_variants") {
    await applyPause(productId, prop.payload.pause as string[], prop.payload.leader as string);
    await notifyCreator(creatorId, "autopilot", "Optimisation appliquée", prop.message);
    return "applied";
  }
  await notifyCreator(creatorId, "proposal", "Une décision t'attend", proposalAlert({ id: data.id, message: prop.message }));
  return "created";
}
