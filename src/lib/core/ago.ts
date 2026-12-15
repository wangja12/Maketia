// Date d'une vente dite simplement : « à l'instant », « il y a 12 min », « il y a 3 h », « hier », « le 12 déc. ».
const MONTHS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

export function ago(when: Date | string, now: Date = new Date()): string {
  const t = new Date(when);
  const s = Math.max(0, Math.round((now.getTime() - t.getTime()) / 1000));
  if (s < 60) return "à l'instant";
  if (s < 3600) return `il y a ${Math.floor(s / 60)} min`;
  if (s < 86_400) return `il y a ${Math.floor(s / 3600)} h`;
  if (s < 2 * 86_400) return "hier";
  return `le ${t.getUTCDate()} ${MONTHS[t.getUTCMonth()]}`;
}
