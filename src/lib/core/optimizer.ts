// Moteur de règles : à partir des chiffres, propose des corrections.
// Seule la coupure d'une variante perdante peut s'appliquer seule (si le pilote automatique est activé).
// Tout ce qui touche au prix, au texte ou aux offres attend le OUI du créateur.
import { decide, type VariantStats } from "./abtest.ts";
import type { FunnelStats } from "./analytics.ts";
import { formatXof } from "./money.ts";

export type ProposalKind =
  | "pause_variants"
  | "new_hook"
  | "recovery_discount"
  | "bump_price"
  | "coaching_upsell";

export interface Proposal {
  kind: ProposalKind;
  /** Message montré au créateur (tableau de bord, e-mail, Telegram). */
  message: string;
  payload: Record<string, unknown>;
  /** Peut s'appliquer sans validation quand le pilote automatique est activé. */
  autoApplicable: boolean;
  /** Clé de déduplication : la même proposition n'est pas refaite tant qu'elle est en attente. */
  dedupeKey: string;
}

export interface OptimizerInput {
  productId: string;
  productTitle: string;
  variants: (VariantStats & { label: string; status: "active" | "paused" | "winner" })[];
  overall: FunnelStats;
  bumpPrice: number | null;
  hasRecoveryDiscount: boolean;
  course?: {
    students: number;
    /** Index de module (0 = premier) et part des élèves qui l'ont fini en moins de 24 h. */
    fastCompletion: { moduleIndex: number; share: number }[];
    hasCoachingOffer: boolean;
  };
}

export function generateProposals(input: OptimizerInput): Proposal[] {
  const out: Proposal[] = [];
  const active = input.variants.filter((v) => v.status === "active");

  if (active.length >= 2) {
    const d = decide(active);
    if (d.losers.length > 0 && d.leaderId) {
      const leader = active.find((v) => v.id === d.leaderId)!;
      const loserLabels = active.filter((v) => d.losers.includes(v.id)).map((v) => v.label);
      out.push({
        kind: "pause_variants",
        message: `🏆 La variante ${leader.label} convertit à ${((leader.conversions / Math.max(1, leader.visitors)) * 100).toFixed(1).replace(".", ",")} %. Je coupe ${loserLabels.join(" et ")} et j'envoie le trafic vers ${leader.label}.`,
        payload: { pause: d.losers, leader: d.leaderId, concluded: d.concluded },
        autoApplicable: true,
        dedupeKey: `pause:${[...d.losers].sort().join(",")}`,
      });
    }
  }

  const o = input.overall;
  if (o.visitors >= 200 && o.earlyBounceRate >= 0.5) {
    out.push({
      kind: "new_hook",
      message: `💡 ${Math.round(o.earlyBounceRate * 100)} % des visiteurs partent avant le premier quart de la page « ${input.productTitle} ». Veux-tu que j'écrive une nouvelle accroche et que je la teste contre l'actuelle ?`,
      payload: { earlyBounceRate: o.earlyBounceRate },
      autoApplicable: false,
      dedupeKey: "new_hook",
    });
  }

  if (o.checkoutStarts >= 20 && o.checkoutAbandonRate >= 0.4 && !input.hasRecoveryDiscount) {
    out.push({
      kind: "recovery_discount",
      message: `⚠ ${Math.round(o.checkoutAbandonRate * 100)} % des personnes qui commencent le paiement ne vont pas au bout. Veux-tu que la relance envoie une réduction de 10 % valable 24 h ?`,
      payload: { percent: 10, validHours: 24 },
      autoApplicable: false,
      dedupeKey: "recovery_discount",
    });
  }

  if (input.bumpPrice != null && o.paid >= 50 && o.bumpTakeRate < 0.05) {
    const newPrice = Math.max(500, Math.round((input.bumpPrice * 0.7) / 100) * 100);
    out.push({
      kind: "bump_price",
      message: `📉 Seulement ${Math.round(o.bumpTakeRate * 100)} % des acheteurs prennent l'offre complémentaire. Veux-tu passer son prix de ${formatXof(input.bumpPrice)} à ${formatXof(newPrice)} ?`,
      payload: { from: input.bumpPrice, to: newPrice },
      autoApplicable: false,
      dedupeKey: `bump_price:${newPrice}`,
    });
  }

  if (input.course && input.course.students >= 10 && !input.course.hasCoachingOffer) {
    const fast = input.course.fastCompletion.find((m) => m.moduleIndex >= 2 && m.share >= 0.7);
    if (fast) {
      out.push({
        kind: "coaching_upsell",
        message: `💡 ${Math.round(fast.share * 100)} % des élèves terminent le module ${fast.moduleIndex + 1} en moins de 24 h. Veux-tu que je prépare une offre de coaching à leur proposer ?`,
        payload: { moduleIndex: fast.moduleIndex, share: fast.share },
        autoApplicable: false,
        dedupeKey: "coaching_upsell",
      });
    }
  }

  return out;
}
