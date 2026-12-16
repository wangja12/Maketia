/**
 * Moyens de paiement que l'acheteur choisit sur la page Maketia, avant d'être envoyé chez GeniusPay.
 * Avec un moyen choisi, GeniusPay ouvre directement la page de l'opérateur (Wave, Orange…) au lieu de sa propre page de choix.
 */
export const PAY_METHODS = [
  { id: "wave", label: "Wave", geniusPay: "wave" },
  { id: "orange", label: "Orange Money", geniusPay: "orange_money" },
  { id: "mtn", label: "MTN MoMo", geniusPay: "mtn_money" },
  { id: "moov", label: "Moov Money", geniusPay: "moov_money" },
  { id: "card", label: "Carte bancaire", geniusPay: "card" },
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
