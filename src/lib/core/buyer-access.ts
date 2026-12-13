// Espace acheteur : on se connecte avec l'e-mail OU le numéro utilisé à l'achat, puis un code à 6 chiffres
// envoyé à l'adresse e-mail de l'achat (l'envoi par SMS demande un fournisseur, pas encore branché).

export const CODE_MINUTES = 10;
export const CODE_MAX_ATTEMPTS = 5;

export type Identifier = { kind: "email"; email: string } | { kind: "phone"; digits: string } | null;

/** E-mail ou numéro ? Le numéro est réduit à ses 8 à 10 derniers chiffres pour comparer quel que soit le format saisi. */
export function parseIdentifier(raw: string): Identifier {
  const v = raw.trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) && v.length <= 254) return { kind: "email", email: v.toLowerCase() };
  const digits = v.replace(/\D/g, "");
  if (/^[+\d\s().-]+$/.test(v) && digits.length >= 8 && digits.length <= 15) return { kind: "phone", digits: digits.slice(-10) };
  return null;
}

/** « wa*****@gmail.com » : assez pour que l'acheteur reconnaisse son adresse, pas assez pour la lire. */
export function maskEmail(email: string): string {
  const [user, domain] = email.split("@");
  if (!domain) return "***";
  const keep = user.length <= 2 ? user.slice(0, 1) : user.slice(0, 2);
  return `${keep}${"*".repeat(Math.max(3, user.length - keep.length))}@${domain}`;
}

/** Code à 6 chiffres, tiré sans biais. */
export function newCode(): string {
  const buf = new Uint32Array(1);
  let n: number;
  do {
    crypto.getRandomValues(buf);
    n = buf[0];
  } while (n >= 4_294_000_000);
  return String(n % 1_000_000).padStart(6, "0");
}
