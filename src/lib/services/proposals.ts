import "server-only";
import { loadBrief } from "./brief.ts";
import { one, q } from "../db/index.ts";
import { generateSalesPage, withAiMeter } from "./ai.ts";
import { applyPause } from "./optimize-run.ts";
import type { Angle, ProductBrief, SalesPageContent } from "../core/salespage.ts";

/**
 * Exécute une proposition après le OUI du créateur.
 * Vérifie toujours que la proposition appartient bien au créateur qui répond.
 */
export async function decideProposal(proposalId: string, creatorId: string, decision: "yes" | "no"): Promise<string> {
  const prop = await one<{ id: string; kind: string; payload: unknown; status: string; product_id: string; creator_id: string }>`
    select id, kind, payload, status, product_id, creator_id from proposals
    where id::text = ${proposalId} and creator_id = ${creatorId}`;
  if (!prop) return "Proposition introuvable.";
  if (prop.status !== "pending") return "Cette proposition a déjà reçu une réponse.";
  if (decision === "no") {
    await q`update proposals set status = 'rejected', decided_at = now() where id = ${prop.id}`;
    return "C'est noté, je ne change rien.";
  }
  // Le filtre sur le statut évite d'appliquer deux fois si le OUI arrive par deux canaux en même temps.
  const claimed = await q`update proposals set status = 'accepted', decided_at = now() where id = ${prop.id} and status = 'pending' returning id`;
  if (!claimed.length) return "Cette proposition a déjà reçu une réponse.";
  try {
    const msg = await apply(prop.kind, prop.product_id, prop.payload as Record<string, unknown>);
    await q`update proposals set status = 'applied' where id = ${prop.id}`;
    return msg;
  } catch (e) {
    console.error("[proposal]", e);
    await q`update proposals set status = 'failed' where id = ${prop.id}`;
    return "Je n'ai pas pu appliquer ce changement. Réessaie depuis le tableau de bord.";
  }
}

async function apply(kind: string, productId: string, payload: Record<string, unknown>): Promise<string> {
  switch (kind) {
    case "mcp_publish":
      await q`update products set status = 'published', updated_at = now() where id = ${productId}`;
      return "C'est fait : le produit est en vente.";
    case "mcp_price": {
      const to = Number(payload.to);
      if (!Number.isInteger(to) || to < 100) throw new Error("Prix invalide.");
      await q`update products set price_xof = ${to}, updated_at = now() where id = ${productId}`;
      return "C'est fait : le nouveau prix est en ligne.";
    }
    case "mcp_page": {
      const vid = String(payload.variant_id);
      if (payload.etat === "gagnante") {
        await q`update page_variants set status = 'paused', weight = 0 where product_id = ${productId} and id::text <> ${vid}`;
        await q`update page_variants set status = 'winner', weight = 100 where product_id = ${productId} and id::text = ${vid}`;
      } else {
        await q`update page_variants set status = 'active', weight = 50 where product_id = ${productId} and id::text = ${vid}`;
      }
      return "C'est fait : la page est en ligne.";
    }
    case "pause_variants":
      await applyPause(productId, payload.pause as string[], payload.leader as string);
      return "C'est fait : le trafic va vers la meilleure variante.";
    case "bump_price":
      await q`update products set bump_price_xof = ${Number(payload.to)}, updated_at = now() where id = ${productId}`;
      return "C'est fait : le nouveau prix de l'offre complémentaire est en ligne.";
    case "recovery_discount":
      // La relance lit les propositions acceptées de ce type pour joindre une réduction.
      return "C'est fait : les prochaines relances proposeront 10 % de réduction pendant 24 h.";
    case "new_hook": {
      const product = await one<{ title: string; type: string; price_xof: number; brief: unknown }>`
        select title, type, price_xof, brief from products where id = ${productId}`;
      const variants = await q<{ id: string; label: string; angle: Angle; content: unknown; status: string }>`
        select id, label, angle, content, status from page_variants where product_id = ${productId}`;
      const base = variants.find((v) => v.status === "winner") ?? variants.find((v) => v.status === "active");
      if (!product || !base) throw new Error("Produit ou variante introuvable.");
      const brief = await loadBrief(productId);
      const owner = await one<{ creator_id: string }>`select creator_id from products where id = ${productId}`;
      if (!owner) throw new Error("Produit introuvable.");
      const page = await withAiMeter(owner.creator_id, "accroche", () =>
        generateSalesPage(brief, base.angle, { hookOnly: true, current: base.content as SalesPageContent }));
      const content = { ...(base.content as SalesPageContent), headline: page.headline, subheadline: page.subheadline };
      const label = nextLabel(variants.map((v) => v.label));
      // On repasse en test : l'ancienne gagnante et la nouvelle accroche à 50/50.
      await q`update page_variants set status = 'active', weight = 50 where id = ${base.id}`;
      await q`
        insert into page_variants (product_id, label, angle, content, status, weight, ai_written)
        values (${productId}, ${label}, ${base.angle}, ${JSON.stringify(content)}::jsonb, 'active', 50, true)`;
      return `C'est fait : la nouvelle accroche (variante ${label}) est testée contre l'actuelle.`;
    }
    case "coaching_upsell":
      return "Ajoute le lien de ton offre de coaching dans la page du produit : il sera proposé aux élèves dans leur espace.";
    default:
      throw new Error(`Type de proposition inconnu : ${kind}`);
  }
}

export function nextLabel(existing: string[]): string {
  for (let i = 0; i < 26; i++) {
    const l = String.fromCharCode(65 + i);
    if (!existing.includes(l)) return l;
  }
  return `V${existing.length + 1}`;
}
