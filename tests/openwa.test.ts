import { test } from "node:test";
import assert from "node:assert/strict";
import { openWaBase, openWaRequest } from "../src/lib/core/openwa.ts";

test("openWaBase n'accepte que https", () => {
  assert.equal(openWaBase("https://wa.exemple.com/"), "https://wa.exemple.com");
  assert.equal(openWaBase("https://wa.exemple.com/api"), "https://wa.exemple.com/api");
  assert.equal(openWaBase("http://wa.exemple.com"), null);
  assert.equal(openWaBase("https://a:b@wa.exemple.com"), null);
  assert.equal(openWaBase("pas une adresse"), null);
});

test("openWaRequest construit l'envoi de texte", () => {
  const r = openWaRequest({ url: "https://wa.exemple.com", apiKey: "k", session: "maketia" }, "07 07 00 00 00", "Nouvelle vente");
  assert.ok(r);
  assert.equal(r.url, "https://wa.exemple.com/api/sessions/maketia/messages/send-text");
  assert.deepEqual(JSON.parse(String(r.init.body)), { chatId: "2250707000000@c.us", text: "Nouvelle vente" });
  assert.equal((r.init.headers as Record<string, string>)["X-API-Key"], "k");
  const r2 = openWaRequest({ url: "https://wa.exemple.com/api/", apiKey: "k", session: "s" }, "2250707000000", "x");
  assert.equal(r2?.url, "https://wa.exemple.com/api/sessions/s/messages/send-text");
});

test("openWaRequest refuse ce qui manque", () => {
  assert.equal(openWaRequest({ url: "https://wa.exemple.com", apiKey: "", session: "s" }, "2250707000000", "x"), null);
  assert.equal(openWaRequest({ url: "https://wa.exemple.com", apiKey: "k", session: "../x" }, "2250707000000", "x"), null);
  assert.equal(openWaRequest({ url: "https://wa.exemple.com", apiKey: "k", session: "s" }, "12", "x"), null);
});

import { pairingHash, validPairingCode } from "../src/lib/core/openwa.ts";

test("code d'appairage", async () => {
  const code = "a".repeat(48);
  assert.equal(validPairingCode(code), true);
  assert.equal(validPairingCode("x".repeat(48)), false);
  assert.equal(validPairingCode("a".repeat(47)), false);
  const h = await pairingHash(code);
  assert.match(h, /^[0-9a-f]{64}$/);
  assert.notEqual(h, await pairingHash("b".repeat(48)));
});
