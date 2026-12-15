import { test } from "node:test";
import assert from "node:assert/strict";
import { envelope, parseDsn, scrub } from "../src/lib/core/error-report.ts";

test("parseDsn", () => {
  assert.deepEqual(parseDsn("https://abc123@o1.ingest.sentry.io/4507"), { endpoint: "https://o1.ingest.sentry.io/api/4507/envelope/", publicKey: "abc123" });
  assert.deepEqual(parseDsn("https://k@app.glitchtip.com/12"), { endpoint: "https://app.glitchtip.com/api/12/envelope/", publicKey: "k" });
  assert.equal(parseDsn("http://k@x.com/1"), null);
  assert.equal(parseDsn("https://x.com/1"), null);
  assert.equal(parseDsn(""), null);
});

test("scrub masque e-mails et numéros", () => {
  assert.equal(scrub("échec pour awa@exemple.ci au 07 07 12 34 56"), "échec pour [e-mail] au [numéro]");
});

test("envelope", () => {
  const e = envelope({ name: "TypeError", message: "x de awa@a.ci" }, { path: "/p/guide?code=1" }, "abc", new Date("2026-12-15T00:00:00Z"));
  const [h, item, ev] = e.trim().split("\n").map((l) => JSON.parse(l));
  assert.equal(h.event_id, "abc");
  assert.equal(item.type, "event");
  assert.equal(ev.exception.values[0].value, "x de [e-mail]");
  assert.equal(ev.transaction, "/p/guide");
});
