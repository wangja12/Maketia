import { test } from "node:test";
import assert from "node:assert/strict";
import { isStatementCode, periodLabel, statementCode, statementPeriod } from "../src/lib/core/statement.ts";

test("relevé : code lisible et vérifiable", () => {
  const c = statementCode(new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]));
  assert.equal(c, "MKR-ABCDE-FGHJK");
  assert.ok(isStatementCode(c));
  assert.ok(!isStatementCode("MKR-ABCDE-FGHJ0"));
});

test("relevé : périodes", () => {
  assert.deepEqual(statementPeriod("2026-12"), { start: "2026-12-01", end: "2027-01-01", label: "décembre 2026" });
  assert.deepEqual(statementPeriod("2026"), { start: "2026-01-01", end: "2027-01-01", label: "année 2026" });
  assert.equal(statementPeriod("2026-13"), null);
  assert.equal(periodLabel("2026-11-01", "2026-12-01"), "novembre 2026");
  assert.equal(periodLabel("2026-01-01", "2027-01-01"), "année 2026");
});
