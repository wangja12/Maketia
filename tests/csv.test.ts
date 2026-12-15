import { test } from "node:test";
import assert from "node:assert/strict";
import { toCsv } from "../src/lib/core/csv.ts";

test("CSV : séparateur, guillemets, formules neutralisées", () => {
  const out = toCsv(["A", "B"], [["x;y", 5], ["=1+1", -3], ['dit "oui"', 0]]);
  assert.ok(out.startsWith("﻿A;B\r\n"));
  assert.ok(out.includes('"x;y";5'));
  assert.ok(out.includes("'=1+1;-3"));
  assert.ok(out.includes('"dit ""oui""";0'));
});
