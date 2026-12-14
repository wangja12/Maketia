// Avis d'acheteurs vérifiés : règles communes (nettoyage du texte, nom affiché, résumé).

export const REVIEW_BODY_MAX = 800;
export const REVIEW_NAME_MAX = 60;

/** Texte d'avis nettoyé : caractères de contrôle retirés, espaces resserrés, longueur bornée. */
export function cleanReviewText(input: string, max = REVIEW_BODY_MAX): string {
  return input
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f​-‏‪-‮]/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, max);
}

/** Nom affiché proposé par défaut : prénom et initiale du nom (« Awa K. »), jamais l'e-mail. */
export function defaultReviewName(buyerName: string | null | undefined): string {
  const parts = (buyerName ?? "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "Acheteur";
  const first = parts[0].slice(0, 30);
  const initial = parts.length > 1 ? ` ${parts[parts.length - 1][0]!.toUpperCase()}.` : "";
  return first.charAt(0).toUpperCase() + first.slice(1) + initial;
}

export function parseRating(v: unknown): number | null {
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= 5 ? n : null;
}

/** Taille lisible d'un fichier, en français (« 820 Ko », « 1,4 Mo »). */
export function humanSize(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} Ko`;
  return `${(bytes / (1024 * 1024)).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} Mo`;
}

/** Description courte de l'extrait gratuit : type de fichier et taille. */
export function sampleLabel(filename: string | null | undefined, bytes: number | null | undefined): string | null {
  if (!filename) return null;
  const ext = filename.includes(".") ? filename.split(".").pop()!.toUpperCase().slice(0, 5) : "";
  return [ext, humanSize(bytes)].filter(Boolean).join(" · ") || null;
}
