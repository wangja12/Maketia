import { test } from "node:test";
import assert from "node:assert/strict";
import { hashPassword, passwordProblem, verifyPassword } from "../src/lib/core/password.ts";

test("mot de passe : bon, mauvais, format inconnu", async () => {
  const h = await hashPassword("Abidjan2026!", 20_000);
  assert.match(h, /^pbkdf2\$20000\$/);
  assert.equal(await verifyPassword("Abidjan2026!", h), true);
  assert.equal(await verifyPassword("abidjan2026!", h), false);
  assert.equal(await verifyPassword("x", null), false);
  assert.equal(await verifyPassword("x", "md5$abc"), false);
  assert.notEqual(await hashPassword("même", 20_000), await hashPassword("même", 20_000));
});

test("règle de longueur", () => {
  assert.ok(passwordProblem("court"));
  assert.equal(passwordProblem("assez-long"), null);
});
