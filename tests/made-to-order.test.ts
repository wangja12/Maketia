import { test } from "node:test";
import assert from "node:assert/strict";
import {
  cleanPersonalName, cleanShotPlan, clampSeconds, explainGeminiError, findMedia, inputMime, interactionState,
  parseCreation, parsePersonalization,
} from "../src/lib/core/made-to-order.ts";

test("prénom accepté ou refusé", () => {
  assert.equal(cleanPersonalName("  Aïcha "), "Aïcha");
  assert.equal(cleanPersonalName("Jean-Marc"), "Jean-Marc");
  assert.equal(cleanPersonalName("N'Golo"), "N'Golo");
  assert.equal(cleanPersonalName("<script>"), null);
  assert.equal(cleanPersonalName(""), null);
  assert.equal(cleanPersonalName("a".repeat(41)), null);
  assert.equal(cleanPersonalName(42), null);
});

test("réglages du produit", () => {
  assert.deepEqual(parsePersonalization({ label: " Prénom de l'enfant " }), { label: "Prénom de l'enfant" });
  assert.equal(parsePersonalization({ label: "" }), null);
  assert.equal(parseCreation({ kind: "autre" }), null);
  const c = parseCreation({ kind: "visit_video", instruction: "Villa moderne" });
  assert.equal(c?.kind, "visit_video");
  assert.equal(c?.instruction, "Villa moderne");
  assert.ok(c?.inputLabel);
});

test("fichier de l'acheteur : extension et contenu doivent concorder", () => {
  const pdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]);
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d]);
  assert.equal(inputMime("plan.pdf", pdf), "application/pdf");
  assert.equal(inputMime("plan.PNG", png), "image/png");
  assert.equal(inputMime("plan.png", pdf), null);
  assert.equal(inputMime("plan.exe", pdf), null);
});

test("plan de tournage nettoyé", () => {
  assert.equal(clampSeconds(30), 10);
  assert.equal(clampSeconds(1), 3);
  assert.equal(clampSeconds("x"), 8);
  const plan = cleanShotPlan({ style: "modern", views: [1, 2, 3, 4, 5, 6, 7].map((i) => ({ label: `V${i}`, prompt: "p", motion: "m", seconds: 7 })) });
  assert.equal(plan?.views.length, 6);
  const total = plan!.views.reduce((a, v) => a + v.seconds, 0);
  assert.ok(total >= 45, `visite de ${total} s`);
  assert.ok(plan!.views.every((v) => v.seconds <= 10));
  const five = cleanShotPlan({ views: [1, 2, 3, 4, 5].map((i) => ({ prompt: "p", seconds: 6 })) });
  assert.equal(five?.views.reduce((a, v) => a + v.seconds, 0), 45);
  assert.equal(cleanShotPlan({ views: [1, 2, 3].map(() => ({ prompt: "p" })) }), null);
  assert.equal(cleanShotPlan({ views: [] }), null);
});

test("média trouvé dans la réponse, quelle que soit sa forme", () => {
  const data = "A".repeat(200);
  assert.equal(findMedia({ output_video: { data } }, "video")?.data, data);
  assert.equal(findMedia({ steps: [{ type: "model_output", content: [{ type: "text", text: "ok" }, { type: "image", data, mime_type: "image/png" }] }] }, "image")?.data, data);
  assert.equal(findMedia({ steps: [{ content: [{ type: "image", data }] }] }, "video"), null);
});

test("état d'une interaction et erreurs claires", () => {
  assert.equal(interactionState({ status: "in_progress" }), "running");
  assert.equal(interactionState({ status: "completed" }), "done");
  assert.equal(interactionState({ status: "failed" }), "failed");
  assert.match(explainGeminiError(429, "Resource exhausted"), /quota/);
  assert.match(explainGeminiError(400, "requires billing"), /payant/);
});
