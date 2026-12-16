import { test } from "node:test";
import assert from "node:assert/strict";
import { geniusPayMethod, needsPhone, parsePayMethod, payMethodLabel } from "../src/lib/core/pay-methods.ts";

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
  assert.equal(geniusPayMethod("moov"), "moov_money");
  assert.equal(geniusPayMethod("card"), "card");
  assert.equal(geniusPayMethod(null), undefined);
  assert.equal(payMethodLabel("wave"), "Wave");
});

test("moyens de paiement : numéro obligatoire pour Orange, MTN et Moov", () => {
  assert.equal(needsPhone("orange"), true);
  assert.equal(needsPhone("moov"), true);
  assert.equal(needsPhone("wave"), false);
  assert.equal(needsPhone("card"), false);
  assert.equal(needsPhone(null), false);
});
