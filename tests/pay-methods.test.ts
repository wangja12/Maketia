import { test } from "node:test";
import assert from "node:assert/strict";
import { geniusPayMethod, parsePayMethod, payMethodLabel } from "../src/lib/core/pay-methods.ts";

test("moyens de paiement : seules les valeurs connues passent", () => {
  assert.equal(parsePayMethod("wave"), "wave");
  assert.equal(parsePayMethod("orange"), "orange");
  assert.equal(parsePayMethod("orange_money"), null);
  assert.equal(parsePayMethod(undefined), null);
  assert.equal(parsePayMethod("<script>"), null);
});

test("moyens de paiement : codes GeniusPay", () => {
  assert.equal(geniusPayMethod("orange"), "orange_money");
  assert.equal(geniusPayMethod("mtn"), "mtn_money");
  assert.equal(geniusPayMethod("moov"), undefined);
  assert.equal(geniusPayMethod("card"), "card");
  assert.equal(geniusPayMethod(null), undefined);
  assert.equal(payMethodLabel("wave"), "Wave");
});
