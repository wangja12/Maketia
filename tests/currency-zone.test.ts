import { test } from "node:test";
import assert from "node:assert/strict";
import { zoneForPhone, zoneOpen } from "../src/lib/core/currency-zone.ts";

test("zones CFA", () => {
  assert.deepEqual(zoneForPhone("+2250707123456"), { currency: "XOF", country: "CI" });
  assert.deepEqual(zoneForPhone("+221771234567"), { currency: "XOF", country: "SN" });
  assert.deepEqual(zoneForPhone("+237677123456"), { currency: "XAF", country: "CM" });
  assert.equal(zoneForPhone("+33612345678"), null);
  assert.equal(zoneOpen(zoneForPhone("+237677123456"), false), false);
  assert.equal(zoneOpen(zoneForPhone("+237677123456"), true), true);
  assert.equal(zoneOpen(null, false), true);
});
