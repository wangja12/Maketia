import { test } from "node:test";
import assert from "node:assert/strict";
import { isPdfName, moduleOpensAt, watermarkLine, watermarkMark, winAnsiSafe } from "../src/lib/core/watermark-text.ts";

test("filigrane : nom, e-mail, date et commande, caractères sûrs", () => {
  const l = watermarkLine({ name: "Awa Koné", email: "awa@x.ci", reference: "MK-ABC", date: new Date("2026-12-14T10:00:00Z") });
  assert.equal(l, "Achete par Awa Koné (awa@x.ci) le 14/12/2026 - commande ...MK-ABC - copie personnelle, ne pas partager");
  const long = watermarkLine({ name: "Awa", email: "a@x.ci", reference: "MK-ABCDEFGHIJKLMNOPQRST", date: new Date("2026-12-14T10:00:00Z") });
  assert.ok(long.includes("...OPQRST") && !long.includes("MK-ABCDEF"));
  assert.equal(watermarkMark({ name: null, email: "a@x.ci", reference: "MK-ABCDEFGHIJKLMNOPQRST" }), "a@x.ci - OPQRST");
  assert.equal(winAnsiSafe("A 🙂 « b » — c"), 'A ? " b " - c');
  assert.ok(watermarkLine({ name: null, email: "a@b.c", reference: "R", date: new Date() }).startsWith("Achete par a@b.c le"));
});

test("PDF et ouverture des modules", () => {
  assert.ok(isPdfName("Guide.PDF") && !isPdfName("a.pdf.zip"));
  assert.equal(moduleOpensAt(new Date("2026-12-01T00:00:00Z"), 7).toISOString(), "2026-12-08T00:00:00.000Z");
  assert.equal(moduleOpensAt(new Date("2026-12-01T00:00:00Z"), 0).toISOString(), "2026-12-01T00:00:00.000Z");
});
