import { test } from "node:test";
import assert from "node:assert/strict";
import { nextActions, type CreatorSignals } from "../src/lib/core/next-action.ts";

const base: CreatorSignals = { products: 1, published: 1, productsWithoutLivePage: 0, visitors30: 200, checkoutStarts30: 10, paid30: 5, paidTotal: 5, payoutReady: true, kycStatus: "approved", abandoned7: 0, activeDiscounts: 1, hasShop: true };

test("prochaine action : rien d'inventé, au plus 3", () => {
  assert.deepEqual(nextActions({ ...base, products: 0 }).map((a) => a.key), ["first"]);
  assert.deepEqual(nextActions(base), []);
  assert.deepEqual(nextActions({ ...base, visitors30: 150, checkoutStarts30: 0, paid30: 0 }).map((a) => a.key), ["hook"]);
  assert.equal(nextActions({ ...base, published: 0, productsWithoutLivePage: 1, payoutReady: false, visitors30: 0 }).length, 3);
  assert.ok(nextActions({ ...base, visitors30: 4 })[0].why.includes("4 visiteurs"));
});
