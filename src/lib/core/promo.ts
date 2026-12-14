// Codes promo : règles pures (tests/promo.test.ts).

export interface DiscountRow {
  kind: string;
  percent: number;
  buyer_email: string | null;
  expires_at: string | Date | null;
  used_at: string | Date | null;
  max_uses: number | null;
  uses: number;
}

/** Un code est valable s'il n'a pas expiré, n'est pas épuisé, et (code de relance) s'il vise bien cet acheteur. */
export function discountValid(d: DiscountRow | null, email: string | null, now = new Date()): boolean {
  if (!d) return false;
  if (d.expires_at && new Date(d.expires_at) <= now) return false;
  if (d.kind === "recovery") {
    if (d.used_at) return false;
    return !d.buyer_email || !email || d.buyer_email.toLowerCase() === email.toLowerCase();
  }
  return d.max_uses == null || d.uses < d.max_uses;
}

/** Code saisi par le créateur : 3 à 20 lettres ou chiffres, en majuscules. */
export function cleanPromoCode(raw: unknown): string | null {
  const v = String(raw ?? "").trim().toUpperCase().replace(/\s+/g, "");
  return /^[A-Z0-9_-]{3,20}$/.test(v) ? v : null;
}

export function parsePromoPercent(raw: unknown): number | null {
  const n = Number(String(raw ?? "").trim().replace(",", ".").replace(/\s*%$/, ""));
  return Number.isInteger(n) && n >= 1 && n <= 90 ? n : null;
}
