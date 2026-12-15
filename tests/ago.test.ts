import { test } from "node:test";
import assert from "node:assert/strict";
import { ago } from "../src/lib/core/ago.ts";

const now = new Date("2026-12-15T16:00:00Z");
test("ago", () => {
  assert.equal(ago(new Date("2026-12-15T15:59:30Z"), now), "à l'instant");
  assert.equal(ago(new Date("2026-12-15T15:48:00Z"), now), "il y a 12 min");
  assert.equal(ago(new Date("2026-12-15T13:00:00Z"), now), "il y a 3 h");
  assert.equal(ago(new Date("2026-12-14T10:00:00Z"), now), "hier");
  assert.equal(ago("2026-12-12T10:00:00Z", now), "le 12 déc.");
});
