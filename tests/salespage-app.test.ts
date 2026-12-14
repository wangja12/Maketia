import { test } from "node:test";
import assert from "node:assert/strict";
import { softwareGuidance, userPrompt } from "../src/lib/core/salespage.ts";

const base = { title: "Caisse Pro", type: "file" as const, priceXof: 10000, audience: "commerçants", problem: "cahier de caisse", result: "caisse tenue sur téléphone" };

test("page d'une application : installation, appareils, sécurité, rien d'inventé", () => {
  const p = userPrompt({ ...base, platforms: ["android", "windows"], appNotes: "caisse et stock" }, "pain");
  assert.match(p, /application ou logiciel à installer/);
  assert.match(p, /Android, Windows/);
  assert.match(p, /comment l'installer/);
  assert.match(p, /antivirus de Maketia/);
  assert.match(p, /N'invente ni numéro de version/);
  assert.match(p, /caisse et stock/);
});

test("produit ordinaire : aucune consigne de logiciel", () => {
  assert.deepEqual(softwareGuidance([]), []);
  assert.doesNotMatch(userPrompt(base, "pain"), /installer/);
});
