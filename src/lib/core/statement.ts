// Relevé de revenus (tests/statement.test.ts) : périodes et code de vérification.

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sans 0/O ni 1/I/L, faciles à confondre

export function statementCode(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < 10; i++) s += ALPHABET[bytes[i] % ALPHABET.length];
  return `MKR-${s.slice(0, 5)}-${s.slice(5)}`;
}

export function isStatementCode(s: string): boolean {
  return /^MKR-[A-HJ-NP-Z2-9]{5}-[A-HJ-NP-Z2-9]{5}$/.test(s);
}

/** Période d'un relevé : « 2026-11 » (un mois) ou « 2026 » (une année). Dates de fin exclues. */
export function statementPeriod(key: string): { start: string; end: string; label: string } | null {
  const months = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  let m = /^(\d{4})-(\d{2})$/.exec(key);
  if (m) {
    const y = Number(m[1]), mo = Number(m[2]);
    if (mo < 1 || mo > 12 || y < 2024 || y > 2100) return null;
    const next = mo === 12 ? `${y + 1}-01-01` : `${y}-${String(mo + 1).padStart(2, "0")}-01`;
    return { start: `${y}-${m[2]}-01`, end: next, label: `${months[mo - 1]} ${y}` };
  }
  m = /^(\d{4})$/.exec(key);
  if (m) {
    const y = Number(m[1]);
    if (y < 2024 || y > 2100) return null;
    return { start: `${y}-01-01`, end: `${y + 1}-01-01`, label: `année ${y}` };
  }
  return null;
}

export function periodLabel(start: string | Date, end: string | Date): string {
  const s = new Date(start), e = new Date(end);
  const sameYear = s.getUTCMonth() === 0 && s.getUTCDate() === 1 && e.getUTCFullYear() === s.getUTCFullYear() + 1 && e.getUTCMonth() === 0;
  if (sameYear) return `année ${s.getUTCFullYear()}`;
  const k = `${s.getUTCFullYear()}-${String(s.getUTCMonth() + 1).padStart(2, "0")}`;
  return statementPeriod(k)?.label ?? `${s.toISOString().slice(0, 10)} au ${e.toISOString().slice(0, 10)}`;
}
