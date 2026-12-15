import { test } from "node:test";
import assert from "node:assert/strict";
import { productFacts } from "../src/lib/core/facts.ts";

test("fiche de faits : seulement ce qui est donné", () => {
  const f = productFacts(
    { title: "Excel facile", type: "file", priceXof: 5000, audience: "Commerçants", problem: "Tableaux", result: "Une caisse tenue", bonus: null, outline: ["Guide.pdf"] },
    { priceXof: 4000, compareAtXof: 5000, page: { faq: [{ q: "Sur téléphone ?", a: "Oui." }], guarantee: "" }, downloads: { hours: 48, max: 5 } },
  );
  assert.ok(f.includes("au lieu de 5"));
  assert.ok(f.includes("Question fréquente : Sur téléphone ? Réponse du créateur : Oui."));
  assert.ok(f.includes("5 fois au plus"));
  assert.ok(!f.includes("Bonus"));
  assert.ok(!/sécurisé|lien par e-mail|paiement unique|rembours/i.test(f));
});
