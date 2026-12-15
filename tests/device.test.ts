import { test } from "node:test";
import assert from "node:assert/strict";
import { describeDevice } from "../src/lib/core/device.ts";

test("appareil : description courte", () => {
  assert.equal(describeDevice("Mozilla/5.0 (Linux; Android 13; SM-A135F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36"), "Android, Chrome");
  assert.equal(describeDevice("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1"), "iPhone ou iPad, Safari");
  assert.equal(describeDevice(null), "appareil inconnu");
});
