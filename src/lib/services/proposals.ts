import "server-only";
import { adminClient } from "../supabase/admin.ts";
import { generateSalesPage } from "./ai.ts";
import { applyPause } from "./optimize-run.ts";
import type { ProductBrief, SalesPageContent } from "../core/salespage.ts";

/**
 * Exécute une proposition après le OUI du créateur.
 * Vérifie toujours que la proposition appartient bien au créateur qui répond.
 */
export async function decideProposal(proposalId: string, creatorId: string, decision: "yes" | "no"): Promise<string> {
  const db = adminClient();
  const { data: prop } = await db
    .from("proposals")
    .select("id, kind, payload, status, product_id, creator_id")
    .eq("id", proposalId)
    .eq("creator_id", creatorId)
    .single();
  if (!prop) return "Proposition introuvable.";
  if (prop.status !== "pending") return "Cette proposition a déjà reçu une réponse.";
  if (decision === "no") {
    await db.from("proposals").update({ status: "rejected", decided_at: new Date().toISOString() }).eq("id", prop.id);
    return "C'est noté, je ne change rien.";
  }
  await db.from("proposals").update({ status: "accepted", decided_at: new Date().toISOString() }).eq("id", prop.id);
  try {
    const msg = await apply(prop.kind, prop.product_id, prop.payload as Record<string, unknown>);
    await db.from("proposals").update({ status: "applied" }).eq("id", prop.id);
    return msg;
  } catch (e) {
    console.error("[proposal]", e);
    await db.from("proposals").update({ status: "failed" }).eq("id", prop.id);
    return "Je n'ai pas pu appliquer ce changement. Réessaie depuis le tableau de bord.";
  }
}

async function apply(kind: string, productId: string, payload: Record<string, unknown>): Promise<string> {
  const db = adminClient();
  switch (kind) {
    case "pause_variants":
      await applyPause(productId, payload.pause as string[], payload.leader as string);
      return "C'est fait : le trafic va vers la meilleure variante.";
    case "bump_price":
      await db.from("products").update({ bump_price_xof: payload.to as number, updated_at: new Date().toISOString() }).eq("id", productId);
      return "C'est fait : le nouveau prix de l'offre complémentaire est en ligne.";
    case "recovery_discount":
      // La relance lit les propositions acceptées de ce type pour joindre une réduction.
      return "C'est fait : les prochaines relances proposeront 10 % de réduction pendant 24 h.";
    case "new_hook": {
      const { data: product } = await db.from("products").select("title, type, price_xof, brief").eq("id", productId).single();
      const { data: variants } = await db.from("page_variants").select("id, label, angle, content, status").eq("product_id", productId);
      const base = (variants ?? []).find((v) => v.status === "winner") ?? (variants ?? []).find((v) => v.status === "active");
      if (!product || !base) throw new Error("Produit ou variante introuvable.");
      const brief = { ...(product.brief as object), title: product.title, type: product.type, priceXof: product.price_xof } as ProductBrief;
      const page = await generateSalesPage(brief, base.angle, { hookOnly: true, current: base.content as SalesPageContent });
      const content = { ...(base.content as SalesPageContent), headline: page.headline, subheadline: page.subheadline };
      const label = nextLabel((variants ?? []).map((v) => v.label));
      // On repasse en test : l'ancienne gagnante et la nouvelle accroche à 50/50.
      await db.from("page_variants").update({ status: "active", weight: 50 }).eq("id", base.id);
      await db.from("page_variants").insert({ product_id: productId, label, angle: base.angle, content, status: "active", weight: 50 });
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
