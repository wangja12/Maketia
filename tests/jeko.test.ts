import { test } from "node:test";
import assert from "node:assert/strict";
import { ivorianPhone, jekoMethod, payMethodsFor } from "../src/lib/core/pay-methods.ts";
import { jekoSignature, verifyJekoWebhook } from "../src/lib/core/jeko-signature.ts";

test("Jèko : codes des moyens et carte exclue", () => {
  assert.equal(jekoMethod("wave"), "wave");
  assert.equal(jekoMethod("orange"), "orange");
  assert.equal(jekoMethod("moov"), "moov");
  assert.equal(jekoMethod("card"), null);
  assert.equal(jekoMethod(null), null);
  assert.deepEqual(payMethodsFor("jeko"), ["wave", "orange", "mtn", "moov"]);
  assert.equal(payMethodsFor("geniuspay").includes("card"), true);
});

test("Jèko : numéro ivoirien au format +225", () => {
  assert.equal(ivorianPhone("07 65 43 21 08"), "+2250765432108");
  assert.equal(ivorianPhone("+225 07 65 43 21 08"), "+2250765432108");
  assert.equal(ivorianPhone("2250765432108"), "+2250765432108");
  assert.equal(ivorianPhone("00225 0765432108"), "+2250765432108");
  assert.equal(ivorianPhone("+221 77 123 45 67"), null);
  assert.equal(ivorianPhone(""), null);
  assert.equal(ivorianPhone(null), null);
});

test("Jèko : signature des webhooks", async () => {
  const secret = "whsec_test_0123456789abcdef";
  const raw = JSON.stringify({ id: "pr_12345", status: "success" });
  const sig = await jekoSignature(raw, secret);
  assert.equal(await verifyJekoWebhook(raw, sig, secret), true);
  assert.equal(await verifyJekoWebhook(raw, sig.toUpperCase(), secret), true);
  assert.equal(await verifyJekoWebhook(raw + " ", sig, secret), false);
  assert.equal(await verifyJekoWebhook(raw, null, secret), false);
  assert.equal(await verifyJekoWebhook(raw, sig, undefined), false);
  assert.equal(await verifyJekoWebhook(raw, sig, "court"), false);
});
