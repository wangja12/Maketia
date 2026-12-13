import { test } from "node:test";
import assert from "node:assert/strict";
import { TEMPLATES, THEMES, parseDesign, pickTemplate, defaultDesign, contrastText, templateById } from "../src/lib/core/design.ts";
import { ANGLE_LIST, auditContent } from "../src/lib/core/salespage.ts";
import { EXEMPLES } from "../src/app/maquette/exemples.ts";

test("chaque angle a au moins deux modèles, tous avec une section prix", () => {
  for (const a of ANGLE_LIST) {
    const list = TEMPLATES.filter((t) => t.angle === a);
    assert.ok(list.length >= 2, a);
    for (const t of list) {
      assert.ok(t.sections.some((s) => s.type === "price"), t.id);
      assert.ok(THEMES.some((th) => th.id === t.themeId), t.id);
    }
  }
  assert.equal(new Set(TEMPLATES.map((t) => t.id)).size, TEMPLATES.length);
});

test("les six angles par défaut ont six thèmes différents", () => {
  const themes = ANGLE_LIST.map((a) => pickTemplate(a, 0).themeId);
  assert.equal(new Set(themes).size, 6);
});

test("parseDesign nettoie un design reçu de l'extérieur", () => {
  const d = parseDesign({
    themeId: "inconnu",
    accent: "red;background:url(x)",
    heroImage: "javascript:alert(1)",
    sections: [{ type: "hero", variant: "bold" }, { type: "hero", variant: "split" }, { type: "script", variant: "x" }, { type: "faq", variant: "zzz" }],
  }, "gain");
  assert.equal(d.themeId, defaultDesign("gain").themeId);
  assert.equal(d.accent, null);
  assert.equal(d.heroImage, null);
  assert.deepEqual(d.sections.map((s) => s.type), ["hero", "faq", "price"]);
  assert.equal(d.sections[1].variant, "accordion");
  const ok = parseDesign({ themeId: "wax", accent: "#123456", heroImage: "https://exemple.ci/a.jpg", sections: [{ type: "price", variant: "box" }, { type: "hero", variant: "split", hidden: true }] });
  assert.equal(ok.accent, "#123456");
  assert.equal(ok.heroImage, "https://exemple.ci/a.jpg");
  assert.equal(ok.sections[1].hidden, true);
});

test("contraste du texte sur la couleur choisie", () => {
  assert.equal(contrastText("#ffffff"), "#111111");
  assert.equal(contrastText("#101010"), "#ffffff");
  assert.ok(templateById("pain-nuit-a"));
});

test("les pages d'exemple de la maquette respectent les règles d'écriture", () => {
  assert.equal(EXEMPLES.length, 6);
  for (const e of EXEMPLES) assert.deepEqual(auditContent(e.content), [], e.angle);
});
