import { test } from "node:test";
import assert from "node:assert/strict";
import { waLink, waPhone } from "../src/lib/core/whatsapp.ts";

test("WhatsApp : numéros et liens", () => {
  assert.equal(waPhone("07 07 12 34 56"), "2250707123456");
  assert.equal(waPhone("+225 07 07 12 34 56"), "2250707123456");
  assert.equal(waPhone("00221 77 123 45 67"), "221771234567");
  assert.equal(waPhone("12"), null);
  assert.equal(waLink("Salut & bienvenue"), "https://wa.me/?text=Salut%20%26%20bienvenue");
  assert.ok(waLink("Merci", "0707123456").startsWith("https://wa.me/2250707123456?text="));
});
