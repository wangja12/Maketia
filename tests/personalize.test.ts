import { test } from "node:test";
import assert from "node:assert/strict";
import { PDFDocument } from "pdf-lib";
import { cleanName, countNameFields, fillName } from "../src/lib/core/personalize.ts";

async function book(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const form = doc.getForm();
  for (let i = 1; i <= 2; i++) {
    const page = doc.addPage([400, 400]);
    page.drawText(`Page ${i}`, { x: 20, y: 360, size: 14 });
    const f = form.createTextField(i === 1 ? "prenom" : "prenom_page2");
    f.addToPage(page, { x: 20, y: 200, width: 200, height: 30 });
  }
  return doc.save();
}

test("prénom accepté ou refusé", () => {
  assert.equal(cleanName("  Aïcha "), "Aïcha");
  assert.equal(cleanName("Jean-Marc"), "Jean-Marc");
  assert.equal(cleanName("<script>"), null);
  assert.equal(cleanName(""), null);
});

test("le prénom est écrit dans tous les champs puis aplati", async () => {
  const pdf = await book();
  assert.equal(await countNameFields(pdf), 2);
  const out = await fillName(pdf, "Aïcha");
  assert.ok(out);
  const doc = await PDFDocument.load(out!);
  assert.equal(doc.getForm().getFields().length, 0);
  assert.equal(doc.getPageCount(), 2);
});

test("PDF sans champ prénom : rien à faire", async () => {
  const doc = await PDFDocument.create();
  doc.addPage();
  const pdf = await doc.save();
  assert.equal(await countNameFields(pdf), 0);
  assert.equal(await fillName(pdf, "Léo"), null);
});
