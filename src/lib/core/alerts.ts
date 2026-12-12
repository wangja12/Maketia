// Textes des alertes envoyées au créateur, et lecture de ses réponses OUI / NON.
import { formatXof } from "./money.ts";
import { pct, type FunnelStats } from "./analytics.ts";

export function saleAlert(p: { productTitle: string; amount: number; bump: boolean; channel: string | null }): string {
  const extra = p.bump ? " (avec l'offre complémentaire)" : "";
  const how = p.channel ? ` via ${p.channel}` : "";
  return `💰 Nouvelle vente : « ${p.productTitle} » à ${formatXof(p.amount)}${extra}${how}. L'accès a été envoyé à l'acheteur.`;
}

export function dailyDigest(p: {
  productTitle: string;
  todayPaid: number;
  todayRevenue: number;
  bestVariant?: { label: string; conversionRate: number } | null;
}): string {
  const head = `🚀 ${p.todayPaid} accès vendus aujourd'hui pour « ${p.productTitle} » (${formatXof(p.todayRevenue)}).`;
  if (!p.bestVariant) return head;
  return `${head} La variante ${p.bestVariant.label} est en tête avec ${pct(p.bestVariant.conversionRate)} de conversion.`;
}

export function funnelSummary(f: FunnelStats): string {
  return [
    `Visiteurs : ${f.visitors}`,
    `Paiements commencés : ${f.checkoutStarts}`,
    `Ventes : ${f.paid} (${pct(f.conversionRate)})`,
    `Chiffre d'affaires : ${formatXof(f.revenue)}`,
    `Panier moyen : ${formatXof(f.aov)}`,
  ].join("\n");
}

/** Code court qui identifie une proposition dans une réponse Telegram, ex. "K7Q2". */
export function proposalCode(id: string): string {
  return id.replace(/-/g, "").slice(0, 6).toUpperCase();
}

export function proposalAlert(p: { id: string; message: string }): string {
  const code = proposalCode(p.id);
  return `${p.message}\n\nRéponds « OUI ${code} » ou « NON ${code} ».`;
}

export interface ParsedReply {
  decision: "yes" | "no";
  code: string;
}

export function parseReply(text: string): ParsedReply | null {
  const m = text
    .trim()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .match(/^(OUI|NON|YES|NO)\s+([A-Z0-9]{4,8})$/);
  if (!m) return null;
  return { decision: m[1] === "OUI" || m[1] === "YES" ? "yes" : "no", code: m[2] };
}
