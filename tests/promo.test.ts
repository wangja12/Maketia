import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanPromoCode, discountValid, parsePromoPercent } from "../src/lib/core/promo.ts";

const base = { kind: "promo", percent: 20, buyer_email: null, expires_at: null, used_at: null, max_uses: null, uses: 0 };

test("code promo du créateur : sans limite, limité, expiré", () => {
  const now = new Date("2026-12-14T12:00:00Z");
  assert.ok(discountValid(base, "a@b.ci", now));
  assert.ok(discountValid({ ...base, max_uses: 3, uses: 2 }, null, now));
  assert.ok(!discountValid({ ...base, max_uses: 3, uses: 3 }, null, now));
  assert.ok(!discountValid({ ...base, expires_at: "2026-12-14T11:00:00Z" }, null, now));
  assert.ok(!discountValid(null, null, now));
});

test("code de relance : une personne, une fois", () => {
  const r = { ...base, kind: "recovery", buyer_email: "A@b.ci", expires_at: "2026-12-15T00:00:00Z" };
  const now = new Date("2026-12-14T12:00:00Z");
  assert.ok(discountValid(r, "a@B.ci", now));
  assert.ok(!discountValid(r, "x@b.ci", now));
  assert.ok(!discountValid({ ...r, used_at: now }, "a@b.ci", now));
});

test("saisie du créateur", () => {
  assert.equal(cleanPromoCode(" noel 25 "), "NOEL25");
  assert.equal(cleanPromoCode("a"), null);
  assert.equal(cleanPromoCode("<x>"), null);
  assert.equal(parsePromoPercent("15 %"), 15);
  assert.equal(parsePromoPercent("95"), null);
  assert.equal(parsePromoPercent("2.5"), null);
});
