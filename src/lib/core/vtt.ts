// Texte brut d'un fichier de sous-titres WebVTT (tests/vtt.test.ts) : sans horaires, numéros ni balises.
export function vttToText(vtt: string): string {
  return vtt
    .replace(/\r/g, "")
    .split("\n")
    .filter((l) => l.trim() && !/^WEBVTT/.test(l) && !/-->/.test(l) && !/^\d+$/.test(l.trim()) && !/^(NOTE|STYLE|REGION)\b/.test(l))
    .map((l) => l.replace(/<[^>]+>/g, "").trim())
    .filter((l, i, a) => l && l !== a[i - 1])
    .join(" ");
}
