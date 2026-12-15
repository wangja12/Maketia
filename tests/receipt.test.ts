import { test } from "node:test";
import assert from "node:assert/strict";
import { maskEmail, receiptCode, receiptValid } from "../src/lib/core/receipt.ts";

const SECRET = "un-secret-de-test-assez-long";
const ID = "3f2b1c4d-1111-4222-8333-444455556666";

test("reçu : le bon code passe, un autre non", async () => {
  const code = await receiptCode(SECRET, ID);
  assert.equal(code.length, 16);
  assert.equal(await receiptValid(SECRET, ID, code), true);
  assert.equal(await receiptValid(SECRET, ID, "A".repeat(16)), false);
  assert.equal(await receiptValid(SECRET, "pas-un-id", code), false);
  assert.equal(await receiptValid("un-autre-secret-assez-long", ID, code), false);
});

test("reçu : e-mail masqué", () => {
  assert.equal(maskEmail("awa.kone@gmail.com"), "a***@gmail.com");
});
