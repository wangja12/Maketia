import "server-only";
import { one, q } from "../db/index.ts";
import { generateProposals, type Proposal } from "../core/optimizer.ts";
import { proposalAlert } from "../core/alerts.ts";
import { courseFastCompletion, productMetrics } from "./metrics.ts";
import { notifyCreator } from "./notify.ts";

/** Coupe les variantes perdantes ; si une seule reste, elle devient la gagnante et reçoit 100 % du trafic. */
export async function applyPause(productId: string, pauseIds: string[], leaderId: string): Promise<void> {
  await q`update page_variants set status = 'paused', weight = 0 where id = any(${pauseIds}::uuid[]) and product_id = ${productId}`;
  const remaining = await q`select id from page_variants where product_id = ${productId} and status = 'active'`;
  if (remaining.length === 1) {
    await q`update page_variants set status = 'winner', weight = 100 where id = ${leaderId} and product_id = ${productId}`;
  }
}

/** Analyse tous les produits publiés, enregistre les propositions et applique celles qui peuvent l'être. */
export async function runOptimizer(): Promise<{ products: number; proposals: number; applied: number }> {
  const products = await q<{
    id: string;
    title: string;
    type: string;
    creator_id: string;
    autopilot: boolean;
    bump_price_xof: number | null;
    coaching_offer_url: string | null;
  }>`select id, title, type, creator_id, autopilot, bump_price_xof, coaching_offer_url from products where status = 'published'`;
  let created = 0;
  let applied = 0;
  for (const p of products) {
    const [metrics, variants, discounts] = await Promise.all([
      productMetrics(p.id),
      q<{ id: string; label: string; status: "active" | "paused" | "winner" }>`select id, label, status from page_variants where product_id = ${p.id}`,
      one<{ n: number }>`
        select count(*)::int as n from proposals
        where product_id = ${p.id} and kind = 'recovery_discount' and status in ('accepted', 'applied')`,
    ]);
    const course = p.type === "course" ? { ...(await courseFastCompletion(p.id)), hasCoachingOffer: !!p.coaching_offer_url } : undefined;
    const proposals = generateProposals({
      productId: p.id,
      productTitle: p.title,
      variants: variants.map((v) => {
        const s = metrics.byVariant.get(v.id);
        return { id: v.id, label: v.label, status: v.status, visitors: s?.visitors ?? 0, conversions: s?.paid ?? 0 };
      }),
      overall: metrics.overall,
      bumpPrice: p.bump_price_xof,
      hasRecoveryDiscount: (discounts?.n ?? 0) > 0,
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
  return { products: products.length, proposals: created, applied };
}

async function recordProposal(productId: string, creatorId: string, prop: Proposal, autopilot: boolean): Promise<"created" | "applied" | "duplicate"> {
  const auto = autopilot && prop.autoApplicable;
  // Une proposition identique qui attend déjà une réponse bloque l'insertion (index unique) : on ne renvoie rien.
  const data = await one<{ id: string }>`
    insert into proposals (product_id, creator_id, kind, message, payload, dedupe_key, status, decided_at)
    values (${productId}, ${creatorId}, ${prop.kind}, ${prop.message}, ${JSON.stringify(prop.payload)}::jsonb, ${prop.dedupeKey},
            ${auto ? "applied" : "pending"}, ${auto ? new Date().toISOString() : null})
    on conflict (product_id, dedupe_key) where status = 'pending' do nothing
    returning id`;
  if (!data) return "duplicate";
  if (auto && prop.kind === "pause_variants") {
    await applyPause(productId, prop.payload.pause as string[], prop.payload.leader as string);
    await notifyCreator(creatorId, "autopilot", "Optimisation appliquée", prop.message);
    return "applied";
  }
  await notifyCreator(creatorId, "proposal", "Une décision t'attend", proposalAlert({ id: data.id, message: prop.message }));
  return "created";
}
