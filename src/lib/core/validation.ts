const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isEmail(value: string): boolean {
  return EMAIL_RE.test(value.trim());
}

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

/**
 * Normalise un numéro de l'UEMOA au format E.164.
 * Sans indicatif, on suppose la Côte d'Ivoire (+225, 10 chiffres).
 */
export function normalizePhone(raw: string, defaultCountry = "225"): string | null {
  let digits = raw.replace(/[^\d+]/g, "");
  if (digits.startsWith("00")) digits = "+" + digits.slice(2);
  if (!digits.startsWith("+")) {
    digits = `+${defaultCountry}${digits}`;
  }
  const body = digits.slice(1);
  if (!/^\d{8,15}$/.test(body)) return null;
  if (body.startsWith("225") && body.length !== 13) return null;
  return `+${body}`;
}

export function requireText(value: unknown, field: string, max = 5000): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`Le champ « ${field} » est obligatoire.`);
  }
  const v = value.trim();
  if (v.length > max) throw new Error(`Le champ « ${field} » est trop long.`);
  return v;
}

export function parsePriceXof(value: unknown): number {
  const n = typeof value === "number" ? value : Number(String(value ?? "").replace(/\s/g, ""));
  if (!Number.isInteger(n) || n < 100 || n > 10_000_000) {
    throw new Error("Le prix doit être un nombre entier entre 100 et 10 000 000 FCFA.");
  }
  return n;
}
