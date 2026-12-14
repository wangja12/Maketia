import { test } from "node:test";
import assert from "node:assert/strict";
import { TEMPLATES, THEMES, parseDesign, pickTemplate, defaultDesign, contrastText, templateById, designFromTemplate, effectiveLength, keptAtLength } from "../src/lib/core/design.ts";
import { ANGLE_LIST, auditContent } from "../src/lib/core/salespage.ts";
import { EXEMPLES } from "../src/lib/demo/exemples.ts";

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

test("un modèle est une mise en page : onze recettes différentes par angle, cinq couleurs sobres seulement", async () => {
  const { PALETTE_IDS, RECIPE_COUNT, STYLES } = await import("../src/lib/core/design.ts");
  assert.equal(RECIPE_COUNT, 11);
  for (const a of ANGLE_LIST) {
    const mine = TEMPLATES.filter((t) => t.angle === a);
    assert.equal(mine.length, 11);
    assert.equal(new Set(mine.map((t) => JSON.stringify(t.sections))).size, 11, a);
    // Les six styles sont proposés pour chaque angle.
    assert.equal(new Set(mine.map((t) => t.style)).size, STYLES.length, a);
    assert.equal(mine[0].id, pickTemplate(a).id);
  }
  assert.equal(PALETTE_IDS.length, 5);
  for (const t of TEMPLATES) assert.ok((PALETTE_IDS as readonly string[]).includes(t.themeId));
  // Les six angles commencent avec des mises en page différentes.
  assert.equal(new Set(ANGLE_LIST.map((a) => JSON.stringify(pickTemplate(a).sections))).size, 6);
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
  const EXTRA = new Set(["fit", "sample", "creator", "reviews"]);
  assert.deepEqual(d.sections.map((s) => s.type).filter((t) => !EXTRA.has(t)), ["hero", "faq", "price"]);
  assert.equal(d.sections.find((s) => s.type === "faq")!.variant, "accordion");
  const ok = parseDesign({ themeId: "wax", accent: "#123456", heroImage: "https://exemple.ci/a.jpg", sections: [{ type: "price", variant: "box" }, { type: "hero", variant: "split", hidden: true }] });
  assert.equal(ok.accent, "#123456");
  assert.equal(ok.heroImage, "https://exemple.ci/a.jpg");
  assert.equal(ok.sections.find((s) => s.type === "hero")!.hidden, true);
});

test("contraste du texte sur la couleur choisie", () => {
  assert.equal(contrastText("#ffffff"), "#111111");
  assert.equal(contrastText("#101010"), "#ffffff");
  assert.ok(templateById("pain-a"));
});

test("les pages d'exemple de la maquette respectent les règles d'écriture", () => {
  assert.equal(EXEMPLES.length, 6);
  for (const e of EXEMPLES) assert.deepEqual(auditContent(e.content), [], e.angle);
});

test("contraste suffisant (WCAG AA) pour tous les thèmes", async () => {
  const { contrastRatio, themeVars, THEMES: themes } = await import("../src/lib/core/design.ts");
  for (const t of themes) {
    const v = themeVars({ v: 1, templateId: "x", themeId: t.id, sections: [] });
    assert.ok(contrastRatio(t.text, t.bg) >= 4.5, `${t.id} texte`);
    assert.ok(contrastRatio(t.muted, t.bg) >= 4.5, `${t.id} texte secondaire`);
    assert.ok(contrastRatio(v["--pg-accent-text"], v["--pg-accent"]) >= 4.5, `${t.id} bouton`);
    assert.ok(contrastRatio(v["--pg-ink"], t.bg) >= 4.5, `${t.id} couleur sur fond`);
  }
  const custom = themeVars({ v: 1, templateId: "x", themeId: "aube", accent: "#ffee00", sections: [] });
  assert.ok(contrastRatio(custom["--pg-accent-text"], "#ffee00") >= 4.5);
});

test("antispam : champ piège et temps de remplissage", async () => {
  const { spamReason } = await import("../src/lib/core/antispam.ts");
  assert.equal(spamReason({ honeypot: "", elapsedMs: 4000 }), null);
  assert.ok(spamReason({ honeypot: "http://spam", elapsedMs: 4000 }));
  assert.ok(spamReason({ honeypot: "", elapsedMs: 300 }));
  assert.ok(spamReason({}));
});

test("titre : la fin mise en valeur reste courte et le texte n'est pas modifié", async () => {
  const { splitAccent } = await import("../src/lib/core/pagetext.ts");
  for (const t of ["Marre de perdre des heures sur un tableau Excel ?", "Deviens la personne qui maîtrise Excel au bureau", "Excel pour ta boutique, ton bureau et ta tontine", "Court titre"]) {
    const [a, b] = splitAccent(t);
    assert.equal((b ? `${a} ${b}` : a).replace(/\s+/g, " "), t);
    if (b) assert.ok(b.split(" ").length <= 6);
  }
});

test("chiffres clés : seulement des faits du produit", async () => {
  const { keyFacts } = await import("../src/lib/core/pagetext.ts");
  const c = EXEMPLES[0].content;
  const f = keyFacts(c, { type: "file", priceXof: 5000 });
  assert.ok(f.length >= 2 && f.length <= 4);
  assert.equal(f[0].big, String(c.contents.length));
  assert.ok(f.some((x) => x.big === "7 jours"));
});

test("splitAccent ne met jamais une ponctuation seule en valeur", async () => {
  const { splitAccent } = await import("../src/lib/core/pagetext.ts");
  const [a, b] = splitAccent("« Excel, ce n'est pas pour moi » ? Parlons-en.");
  assert.equal(b, "Parlons-en.");
  assert.equal(`${a} ${b}`, "« Excel, ce n'est pas pour moi » ? Parlons-en.");
  const [, c] = splitAccent("Marre de perdre des heures sur un tableau Excel ?");
  assert.equal(c, "tableau Excel ?");
});

test("images de page : https ou image envoyée sur Maketia, rien d'autre", async () => {
  const { imageUrl } = await import("../src/lib/core/design.ts");
  assert.equal(imageUrl("https://exemple.com/a.jpg"), "https://exemple.com/a.jpg");
  const ok = `/api/images?p=${encodeURIComponent("produits/u1/p1/images/abc-photo.png")}`;
  assert.equal(imageUrl(ok), ok);
  assert.equal(imageUrl(`/api/images?p=${encodeURIComponent("produits/u1/p1/fichier-vendu.pdf")}`), null);
  assert.equal(imageUrl("javascript:alert(1)"), null);
  assert.equal(imageUrl("http://exemple.com/a.jpg"), null);
});

test("le style suit le modèle et se vérifie à la lecture", async () => {
  const { designFromTemplate, templateById, parseDesign, themeVars } = await import("../src/lib/core/design.ts");
  const g = designFromTemplate(templateById("pain-g")!);
  assert.equal(g.style, "editorial");
  // Un style inconnu est remplacé par celui du modèle.
  assert.equal(parseDesign({ ...g, style: "nimporte" }).style, "editorial");
  // Ancienne page sans style : celui de son modèle, « classique » pour les six premiers.
  assert.equal(parseDesign({ templateId: "pain-b", sections: g.sections }).style, "classique");
  // Cinéma : fond sombre et texte clair, quelle que soit la couleur choisie.
  const j = themeVars(designFromTemplate(templateById("gain-j")!));
  assert.equal(j["--pg-bg"], "#0c0d10");
});

test("blocs ajoutés : pour qui, extrait, créateur et avis, à leur place", () => {
  const d = designFromTemplate(templateById("pain-a")!);
  const types = d.sections.map((s) => s.type);
  for (const t of ["fit", "sample", "creator", "reviews"]) assert.equal(types.filter((x) => x === t).length, 1, t);
  // L'avis et la présentation passent juste avant l'offre ; l'extrait suit le contenu.
  assert.equal(types.indexOf("reviews"), types.indexOf("price") - 1);
  assert.ok(types.indexOf("creator") < types.indexOf("reviews"));
  assert.equal(types.indexOf("sample"), types.indexOf("contents") + 1);
  // Les modèles eux-mêmes ne changent pas : les blocs s'ajoutent seulement au design d'une page.
  assert.ok(!templateById("pain-a")!.sections.some((s) => s.type === "fit"));
});

test("longueur de page selon le prix", () => {
  assert.equal(effectiveLength(undefined, 1000), "long");
  assert.equal(effectiveLength("auto", 3000), "court");
  assert.equal(effectiveLength("auto", 5000), "moyen");
  assert.equal(effectiveLength("auto", 24999), "moyen");
  assert.equal(effectiveLength("auto", 25000), "long");
  assert.equal(effectiveLength("court", 90000), "court");
  // Ce qui aide à décider reste toujours, même sur une page courte.
  for (const t of ["hero", "contents", "benefits", "faq", "price", "reviews"] as const) assert.ok(keptAtLength(t, "court", 1000), t);
  assert.ok(!keptAtLength("problem", "court", 1000));
  assert.ok(keptAtLength("problem", "moyen", 1000));
  assert.ok(!keptAtLength("objections", "auto", 10000));
  assert.ok(keptAtLength("objections", "auto", 30000));
  const p = parseDesign({ length: "auto", sections: [{ type: "hero", variant: "split" }, { type: "price", variant: "box" }] });
  assert.equal(p.length, "auto");
  assert.equal(parseDesign({ length: "infini", sections: [] }).length, undefined);
});
