// Sous-titres importés par le créateur (fichier .srt ou .vtt), une piste par langue et par vidéo.
// Pas d'IA : le créateur fournit lui-même ses traductions.

export const SUBTITLE_MAX_BYTES = 1024 * 1024;

export const SUBTITLE_LANGS: { code: string; name: string }[] = [
  { code: "fr", name: "Français" },
  { code: "en", name: "English" },
  { code: "es", name: "Español" },
  { code: "pt", name: "Português" },
  { code: "ar", name: "العربية" },
  { code: "de", name: "Deutsch" },
  { code: "it", name: "Italiano" },
  { code: "sw", name: "Kiswahili" },
  { code: "wo", name: "Wolof" },
  { code: "ha", name: "Hausa" },
  { code: "yo", name: "Yorùbá" },
  { code: "zh", name: "中文" },
];

export function langName(code: string): string | null {
  return SUBTITLE_LANGS.find((l) => l.code === code)?.name ?? null;
}

const TIME = /(\d{1,2}:)?\d{1,2}:\d{2}[.,]\d{1,3}\s*-->\s*(\d{1,2}:)?\d{1,2}:\d{2}[.,]\d{1,3}/;

/** Convertit un fichier SRT en WebVTT (virgules des temps en points, en-tête WEBVTT). Un VTT est renvoyé tel quel. */
export function toVtt(raw: string): string {
  const text = raw.replace(/^﻿/, "").replace(/\r\n?/g, "\n").trim();
  if (/^WEBVTT/.test(text)) return text + "\n";
  const body = text
    .split(/\n{2,}/)
    .map((block) => {
      const lines = block.split("\n");
      // Numéro de séquence SRT en première ligne : retiré.
      if (/^\d+$/.test(lines[0].trim()) && lines[1] && TIME.test(lines[1])) lines.shift();
      if (lines[0]) lines[0] = lines[0].replace(/(\d{2}:\d{2}),(\d{1,3})/g, "$1.$2");
      return lines.join("\n");
    })
    .join("\n\n");
  return `WEBVTT\n\n${body}\n`;
}

/** Problème du fichier, ou null s'il est utilisable. */
export function subtitleProblem(raw: string, bytes: number): string | null {
  if (bytes > SUBTITLE_MAX_BYTES) return "Fichier de sous-titres trop lourd (1 Mo au plus).";
  if (!TIME.test(raw)) return "Ce fichier ne ressemble pas à des sous-titres .srt ou .vtt (aucun minutage trouvé).";
  return null;
}
