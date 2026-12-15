// Relances WhatsApp des acheteurs par le numéro du créateur relié à OpenWA (tests/wa-followup.test.ts).
// OpenWA n'est pas l'API officielle de Meta : WhatsApp peut bloquer un numéro qui écrit trop ou à des inconnus.
// D'où ces garde-fous : seulement les acheteurs qui ont coché la case et donné leur numéro, réponse STOP respectée,
// 2 messages au plus par acheteur en 30 jours, un plafond par jour et par numéro (plus bas la première semaine),
// et une pause entre deux envois. L'e-mail part toujours, WhatsApp vient en plus.
import { safeEqual, toHex } from "./encoding.ts";
import { hmac } from "./tokens.ts";
import { waPhone } from "./whatsapp.ts";

export type WaKind = "abandoned" | "failed" | "thanks";

export const PER_BUYER_30D = 2;
export const WARMUP_DAYS = 7;
export const WARMUP_DAILY_CAP = 5;
export const DEFAULT_DAILY_CAP = 20;

/** « STOP », « Arrêt », « stop. », « Désinscrire »… (le message entier, pas un mot au milieu d'une phrase). */
export function isStop(text: unknown): boolean {
  if (typeof text !== "string") return false;
  const t = text.normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toUpperCase().replace(/[.!\s]+$/g, "");
  return ["STOP", "ARRET", "ARRETER", "STOPP", "DESINSCRIRE", "DESABONNER", "UNSUBSCRIBE", "STOP MERCI"].includes(t);
}

/** Numéro de l'expéditeur d'un message entrant (« 2250707000000@c.us », ou senderPhone pour un identifiant @lid). */
export function senderPhone(from: unknown, sender?: unknown): string | null {
  if (typeof sender === "string" && waPhone(sender)) return waPhone(sender);
  if (typeof from !== "string" || !from.endsWith("@c.us")) return null;
  return waPhone(from.slice(0, -5));
}

export function dailyCap(connectedAt: Date | null, now: Date, configured = DEFAULT_DAILY_CAP): number {
  const cap = Math.max(1, Math.min(configured, 200));
  if (!connectedAt) return Math.min(cap, WARMUP_DAILY_CAP);
  const days = (now.getTime() - connectedAt.getTime()) / 86_400_000;
  return days < WARMUP_DAYS ? Math.min(cap, WARMUP_DAILY_CAP) : cap;
}

export interface SendCheck {
  optedOut: boolean;
  sentToBuyer30d: number;
  sentTodayByCreator: number;
  cap: number;
}

export function mayFollowUp(c: SendCheck): "ok" | "stop" | "buyer_limit" | "daily_limit" {
  if (c.optedOut) return "stop";
  if (c.sentToBuyer30d >= PER_BUYER_30D) return "buyer_limit";
  if (c.sentTodayByCreator >= c.cap) return "daily_limit";
  return "ok";
}

/** Pause entre deux messages d'un même numéro : entre 20 et 45 secondes, jamais régulière. */
export function spacingMs(rand: number = Math.random()): number {
  return Math.round(20_000 + Math.min(Math.max(rand, 0), 1) * 25_000);
}

const STOP_LINE = "Réponds STOP pour ne plus recevoir de message.";

export function followUpText(kind: WaKind, o: { buyerName: string | null; creatorName: string; title: string; link: string }): string {
  const hello = `Bonjour${o.buyerName ? " " + o.buyerName.split(/\s+/)[0] : ""}, c'est ${o.creatorName}.`;
  if (kind === "thanks") {
    return `${hello} Merci pour ton achat de « ${o.title} ». Ton accès t'a été envoyé par e-mail. Si tu as une question, réponds simplement ici.\n\n${STOP_LINE}`;
  }
  const why = kind === "failed" ? "le paiement n'a pas abouti" : "le paiement ne s'est pas terminé";
  return `${hello} Tu as commencé à acheter « ${o.title} », mais ${why}. Ça arrive souvent avec Mobile Money. Tu peux reprendre ici : ${o.link}\n\n${STOP_LINE}`;
}

export const STOP_CONFIRM = "C'est noté : tu ne recevras plus de message automatique de ma part.";

/** Secret de signature du webhook OpenWA d'une session, dérivé du secret du serveur (rien à stocker). */
export async function webhookSecret(serverSecret: string, sessionId: string): Promise<string> {
  return toHex(await hmac(serverSecret, `openwa-webhook:${sessionId}`));
}

export async function verifyOpenWaSignature(rawBody: string, header: string | null, secret: string): Promise<boolean> {
  if (!header || !header.startsWith("sha256=")) return false;
  const expected = "sha256=" + toHex(await hmac(secret, rawBody));
  return safeEqual(header, expected);
}

/** Nom de session OpenWA d'un créateur : lettres, chiffres et tirets seulement. */
export function sessionNameFor(creatorId: string): string {
  return `mk-${creatorId.replace(/[^0-9a-f]/gi, "").slice(0, 16).toLowerCase()}`;
}
