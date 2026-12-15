// CSV lisible par Excel en français (tests/csv.test.ts) : séparateur « ; », BOM UTF-8, et cellules neutralisées
// contre les formules (une cellule qui commence par = + - @ est préfixée d'une apostrophe).
export function toCsv(head: string[], rows: (string | number)[][]): string {
  const cell = (v: string | number) => {
    let s = String(v);
    if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "﻿" + [head, ...rows].map((r) => r.map(cell).join(";")).join("\r\n") + "\r\n";
}
