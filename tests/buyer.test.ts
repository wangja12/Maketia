import { test } from "node:test";
import assert from "node:assert/strict";
import { maskEmail, newCode, parseIdentifier } from "../src/lib/core/buyer-access.ts";

test("espace acheteur : e-mail ou numéro, masque, code", () => {
  assert.deepEqual(parseIdentifier(" Awa.K@Gmail.com "), { kind: "email", email: "awa.k@gmail.com" });
  assert.deepEqual(parseIdentifier("07 07 12 34 56"), { kind: "phone", digits: "0707123456" });
  assert.deepEqual(parseIdentifier("+225 07 07 12 34 56"), { kind: "phone", digits: "0707123456" });
  assert.equal(parseIdentifier("bonjour"), null);
  assert.equal(parseIdentifier("123"), null);
  assert.equal(maskEmail("wangja@gmail.com"), "wa****@gmail.com");
  assert.equal(maskEmail("a@b.co"), "a***@b.co");
  for (let i = 0; i < 50; i++) assert.match(newCode(), /^\d{6}$/);
});
