/**
 * Moyens de paiement que l'acheteur choisit sur la page Maketia, avant d'être envoyé chez le prestataire.
 * Avec un moyen choisi, GeniusPay ou Jèko ouvre directement la page de l'opérateur (Wave, Orange…) au lieu de sa propre page de choix.
 * Jèko n'accepte pas la carte par son API : `jeko: null`.
 */
export const PAY_METHODS = [
  { id: "wave", label: "Wave", geniusPay: "wave", jeko: "wave" },
  { id: "orange", label: "Orange Money", geniusPay: "orange_money", jeko: "orange" },
  { id: "mtn", label: "MTN MoMo", geniusPay: "mtn_money", jeko: "mtn" },
  { id: "moov", label: "Moov Money", geniusPay: "moov_money", jeko: "moov" },
  { id: "card", label: "Carte bancaire", geniusPay: "card", jeko: null },
] as const;

export type PayMethodId = (typeof PAY_METHODS)[number]["id"];

/** Lit le moyen envoyé par le navigateur ; tout autre valeur donne null (page de choix de GeniusPay). */
export function parsePayMethod(v: unknown): PayMethodId | null {
  return PAY_METHODS.some((m) => m.id === v) ? (v as PayMethodId) : null;
}

export function geniusPayMethod(id: PayMethodId | null): string | undefined {
  return (id && PAY_METHODS.find((m) => m.id === id)?.geniusPay) || undefined;
}

/** Orange, MTN et Moov demandent le numéro du payeur : le champ téléphone devient obligatoire. */
export function needsPhone(id: PayMethodId | null): boolean {
  return id === "orange" || id === "mtn" || id === "moov";
}

export function payMethodLabel(id: PayMethodId | null): string | null {
  return id ? (PAY_METHODS.find((m) => m.id === id)?.label ?? null) : null;
}

export function jekoMethod(id: PayMethodId | null): string | null {
  return (id && PAY_METHODS.find((m) => m.id === id)?.jeko) || null;
}

/** Moyens proposés sur la page de vente selon le prestataire actif. */
export function payMethodsFor(provider: "geniuspay" | "jeko" | "paystack"): PayMethodId[] {
  if (provider === "jeko") return PAY_METHODS.filter((m) => m.jeko).map((m) => m.id);
  return PAY_METHODS.map((m) => m.id);
}

/**
 * Numéro ivoirien au format attendu par Jèko (+225 et 10 chiffres), ou null s'il n'en est pas un.
 * Accepte « 07 65 43 21 08 », « 0765432108 », « +2250765432108 » ou « 2250765432108 ».
 */
export function ivorianPhone(phone: string | null | undefined): string | null {
  if (!phone) return null;
  let d = phone.replace(/[^\d]/g, "");
  if (d.startsWith("00225")) d = d.slice(5);
  else if (d.startsWith("225") && d.length === 13) d = d.slice(3);
  return /^0\d{9}$/.test(d) ? `+225${d}` : null;
}
