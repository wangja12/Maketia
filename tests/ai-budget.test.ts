import { test } from "node:test";
import assert from "node:assert/strict";
import { aiMonthlyLimit, estimateCostUsd, DEFAULT_AI_ACTIONS_NO_SALES, DEFAULT_AI_ACTIONS_WITH_SALES } from "../src/lib/core/ai-budget.ts";

test("plafond IA : plus bas sans vente, réglable", () => {
  assert.equal(aiMonthlyLimit(0), DEFAULT_AI_ACTIONS_NO_SALES);
  assert.equal(aiMonthlyLimit(3), DEFAULT_AI_ACTIONS_WITH_SALES);
  assert.equal(aiMonthlyLimit(0, { noSales: 5 }), 5);
  assert.equal(aiMonthlyLimit(1, { noSales: 50, withSales: 20 }), 50);
});

test("coût IA : rien d'inventé sans prix", () => {
  assert.equal(estimateCostUsd(1000, 1000, null, 2), null);
  assert.equal(estimateCostUsd(1_000_000, 500_000, 0.5, 2), 1.5);
});
