// Affiliation, offres Maketia et offre de départ : règles pures (sans base de données), testées dans tests/affiliation.test.ts.

/** Catégories communes au catalogue d'affiliation et au contrôle « jamais un produit concurrent ». */
export const CATEGORIES = [
  ["business", "Business et entrepreneuriat"],
  ["marketing", "Marketing et réseaux sociaux"],
  ["argent", "Argent, finances et investissement"],
  ["carriere", "Carrière et emploi"],
  ["tech", "Informatique et outils numériques"],
  ["design", "Design, photo et vidéo"],
  ["langues", "Langues"],
  ["etudes", "Études et examens"],
  ["sante", "Santé, sport et bien-être"],
  ["beaute", "Beauté et mode"],
  ["cuisine", "Cuisine"],
  ["famille", "Famille, couple et éducation"],
  ["developpement", "Développement personnel"],
  ["spiritualite", "Spiritualité et religion"],
  ["agriculture", "Agriculture et élevage"],
  ["metiers", "Métiers manuels et artisanat"],
  ["loisirs", "Loisirs, jeux et musique"],
  ["autre", "Autre"],
] as const;

export type Category = (typeof CATEGORIES)[number][0];

export function isCategory(v: unknown): v is Category {
  return typeof v === "string" && CATEGORIES.some(([k]) => k === v);
}

export function categoryLabel(v: string | null | undefined): string {
  return CATEGORIES.find(([k]) => k === v)?.[1] ?? "Sans catégorie";
}

/** Part de l'affilié permise (en points de base) : de 5 % à 80 %. */
export const AFFILIATE_MIN_BPS = 500;
export const AFFILIATE_MAX_BPS = 8000;
/** Part proposée par défaut au créateur qui ouvre l'affiliation. */
export const AFFILIATE_DEFAULT_BPS = 3000;
/** Préavis avant qu'une baisse de part ou une fermeture touche les affiliés déjà inscrits. */
export const AFFILIATE_NOTICE_DAYS = 7;
export const AFFILIATE_CLOSE_NOTICE_DAYS = 15;
/** Délai avant qu'une commission soit versable (laisse passer les litiges de paiement). */
export const COMMISSION_HOLD_HOURS = 72;
/** Durée pendant laquelle un clic sur un lien d'affilié compte. */
export const ATTRIBUTION_DAYS = 30;
/** Part reversée au créateur quand son acheteur prend une offre Maketia (après l'achat ou au départ). */
export const DEFAULT_REFERRAL_BPS = 3000;

export function referralBps(env: string | undefined): number {
  const n = Number(env);
  return Number.isInteger(n) && n >= 0 && n <= 9000 ? n : DEFAULT_REFERRAL_BPS;
}

/** « 30 » (pour cent) saisi par le créateur → 3000 points de base, ou null si hors limites. */
export function parsePercentToBps(v: unknown): number | null {
  const s = String(v ?? "").trim().replace(",", ".").replace(/\s*%$/, "");
  if (!/^\d{1,2}(\.\d)?$/.test(s)) return null;
  const bps = Math.round(Number(s) * 100);
  return bps >= AFFILIATE_MIN_BPS && bps <= AFFILIATE_MAX_BPS ? bps : null;
}

export function bpsLabel(bps: number): string {
  const p = bps / 100;
  return `${Number.isInteger(p) ? p : p.toFixed(1).replace(".", ",")} %`;
}

export function shareOf(amountXof: number, bps: number): number {
  return Math.floor((amountXof * bps) / 10_000);
}

/** Ce que garde le créateur sur une vente d'affilié : prix − commission Maketia − part de l'affilié. */
export function creatorNetWithAffiliate(priceXof: number, platformBps: number, affiliateBps: number): { platform: number; affiliate: number; creator: number } {
  const platform = Math.round((priceXof * platformBps) / 10_000);
  const affiliate = shareOf(priceXof, affiliateBps);
  return { platform, affiliate, creator: Math.max(0, priceXof - platform - affiliate) };
}

export interface AffiliateTerms {
  affiliate_bps: number | null;
  affiliate_bps_next: number | null;
  affiliate_bps_next_at: string | Date | null;
  affiliate_ends_at: string | Date | null;
}

/** Part en vigueur à cette date, ou null si l'affiliation est fermée. */
export function effectiveAffiliateBps(p: AffiliateTerms, now = new Date()): number | null {
  if (p.affiliate_bps == null) return null;
  if (p.affiliate_ends_at && new Date(p.affiliate_ends_at) <= now) return null;
  if (p.affiliate_bps_next != null && p.affiliate_bps_next_at && new Date(p.affiliate_bps_next_at) <= now) return p.affiliate_bps_next;
  return p.affiliate_bps;
}

/**
 * Nouvelle part choisie par le créateur : une hausse s'applique tout de suite ;
 * une baisse attend le préavis si des affiliés ont déjà un lien.
 */
export function planRateChange(
  current: AffiliateTerms,
  nextBps: number,
  hasAffiliates: boolean,
  now = new Date(),
): Pick<AffiliateTerms, "affiliate_bps" | "affiliate_bps_next" | "affiliate_bps_next_at"> {
  const live = effectiveAffiliateBps({ ...current, affiliate_ends_at: null }, now);
  if (live == null || nextBps >= live || !hasAffiliates) {
    return { affiliate_bps: nextBps, affiliate_bps_next: null, affiliate_bps_next_at: null };
  }
  return {
    affiliate_bps: live,
    affiliate_bps_next: nextBps,
    affiliate_bps_next_at: new Date(now.getTime() + AFFILIATE_NOTICE_DAYS * 86_400_000),
  };
}

const CODE_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

/** Code de lien d'affilié : 10 caractères, sans lettres ambiguës. */
export function newAffiliateCode(bytes = crypto.getRandomValues(new Uint8Array(10))): string {
  let s = "";
  for (const b of bytes) s += CODE_ALPHABET[b % CODE_ALPHABET.length];
  return s;
}

export function isAffiliateCode(v: unknown): v is string {
  return typeof v === "string" && /^[a-z2-9]{10}$/.test(v);
}

/** Lit le code d'affilié dans l'en-tête Cookie (dernier lien cliqué). */
export function affiliateCodeFromCookie(header: string | null): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === "mk_aff") {
      const v = decodeURIComponent(rest.join("="));
      return isAffiliateCode(v) ? v : null;
    }
  }
  return null;
}

export interface OfferCandidate {
  id: string;
  price_xof: number;
  category: string | null;
  creator_id: string;
}

/**
 * Choisit l'offre Maketia à montrer : jamais de la même catégorie que le produit du créateur,
 * jamais un produit déjà acheté par cette personne, jamais le produit lui-même,
 * et, pour l'offre de départ, moins cher que le produit quitté.
 * Le choix tourne selon une clé (référence de commande, visiteur) pour répartir les offres.
 */
export function pickMaketiaOffer<T extends OfferCandidate>(
  candidates: T[],
  ctx: { productId: string; category: string | null; boughtIds?: Iterable<string>; maxPriceXof?: number; seed: string },
): T | null {
  if (!ctx.category) return null; // sans catégorie, on ne peut pas garantir l'absence de concurrence
  const bought = new Set(ctx.boughtIds ?? []);
  const ok = candidates
    .filter((c) => c.id !== ctx.productId && !bought.has(c.id) && c.category && c.category !== ctx.category)
    .filter((c) => ctx.maxPriceXof == null || c.price_xof < ctx.maxPriceXof)
    .sort((a, b) => a.id.localeCompare(b.id));
  if (!ok.length) return null;
  let h = 0;
  for (const ch of ctx.seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return ok[h % ok.length];
}

/** Message prêt à partager par l'affilié (sans IA, sans promesse inventée). */
export function shareMessage(title: string, subtitle: string | null, link: string): string {
  const lead = subtitle?.trim() ? `${subtitle.trim().replace(/[.!?…]*$/, "")}.` : "";
  return [`Je te recommande « ${title} ».`, lead, `Tout est expliqué ici : ${link}`].filter(Boolean).join(" ");
}
