// Texte du filigrane des PDF (tests/watermark.test.ts). La police standard des PDF ne connaît que l'alphabet latin courant.

/** Remplace les caractères que la police standard (WinAnsi) ne sait pas écrire. */
export function winAnsiSafe(s: string): string {
  return s
    .replace(/[‘’]/g, "'")
    .replace(/[“”«»]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/[^\x20-\x7E\u00A0-\u00FF]/gu, "?")
    .slice(0, 160);
}

/** Fin de la référence seulement : la référence complète ouvre l'accès, elle ne doit pas circuler avec le PDF. */
export function shortRef(reference: string): string {
  return reference.length > 6 ? reference.slice(-6) : reference;
}

export function watermarkLine(o: { name: string | null; email: string; reference: string; date: Date }): string {
  const d = o.date.toISOString().slice(0, 10).split("-").reverse().join("/");
  const who = o.name?.trim() ? `${o.name.trim()} (${o.email})` : o.email;
  return winAnsiSafe(`Achete par ${who} le ${d} - commande ...${shortRef(o.reference)} - copie personnelle, ne pas partager`);
}

/** Marque en travers de chaque page, très pâle : le nom (ou l'e-mail) de l'acheteur et la fin de sa commande. */
export function watermarkMark(o: { name: string | null; email: string; reference: string }): string {
  return winAnsiSafe(`${o.name?.trim() || o.email} - ${shortRef(o.reference)}`).slice(0, 60);
}

export function isPdfName(filename: string): boolean {
  return /\.pdf$/i.test(filename.trim());
}

/** Seuil au-delà duquel on livre le fichier d'origine (temps de traitement). */
export const WATERMARK_MAX_BYTES = 40 * 1024 * 1024;

/** Jours avant l'ouverture d'un module, à partir de la date d'achat. 0 = ouvert. */
export function moduleOpensAt(purchasedAt: Date, unlockAfterDays: number): Date {
  return new Date(purchasedAt.getTime() + Math.max(0, unlockAfterDays) * 86_400_000);
}
