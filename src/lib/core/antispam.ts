// Antispam des formulaires publics : champ piège invisible et temps minimal de remplissage.
// Un humain ne voit pas le champ « site_web » et met plus d'une seconde et demie à remplir un formulaire.

export const HONEYPOT_FIELD = "site_web";
export const MIN_FILL_MS = 1500;

export interface SpamSignals {
  honeypot?: unknown;
  /** Millisecondes écoulées entre l'affichage du formulaire et l'envoi, mesurées par le navigateur. */
  elapsedMs?: unknown;
}

/** Renvoie la raison du refus, ou null si l'envoi a l'air humain. */
export function spamReason(s: SpamSignals): string | null {
  if (typeof s.honeypot === "string" && s.honeypot.trim() !== "") return "champ piège rempli";
  const ms = Number(s.elapsedMs);
  if (!Number.isFinite(ms) || ms < MIN_FILL_MS) return "envoi trop rapide";
  return null;
}
