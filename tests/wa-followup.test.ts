import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import {
  dailyCap, followUpText, isStop, mayFollowUp, senderPhone, sessionNameFor, spacingMs, verifyOpenWaSignature, webhookSecret,
} from "../src/lib/core/wa-followup.ts";

test("isStop", () => {
  for (const t of ["STOP", "stop", " Stop. ", "Arrêt", "arreter", "Désinscrire", "stop!"]) assert.equal(isStop(t), true, t);
  for (const t of ["je veux pas stop maintenant", "bonjour", "", null, 3]) assert.equal(isStop(t), false, String(t));
});

test("senderPhone", () => {
  assert.equal(senderPhone("2250707000000@c.us"), "2250707000000");
  assert.equal(senderPhone("12345@lid", "2250707000000"), "2250707000000");
  assert.equal(senderPhone("12345@lid"), null);
  assert.equal(senderPhone("120363@g.us"), null);
});

test("plafonds", () => {
  const now = new Date("2026-12-20T10:00:00Z");
  assert.equal(dailyCap(new Date("2026-12-18T10:00:00Z"), now), 5);
  assert.equal(dailyCap(new Date("2026-12-01T10:00:00Z"), now), 20);
  assert.equal(dailyCap(null, now, 50), 5);
  assert.equal(dailyCap(new Date("2026-11-01T10:00:00Z"), now, 500), 200);
  assert.equal(mayFollowUp({ optedOut: true, sentToBuyer30d: 0, sentTodayByCreator: 0, cap: 5 }), "stop");
  assert.equal(mayFollowUp({ optedOut: false, sentToBuyer30d: 2, sentTodayByCreator: 0, cap: 5 }), "buyer_limit");
  assert.equal(mayFollowUp({ optedOut: false, sentToBuyer30d: 1, sentTodayByCreator: 5, cap: 5 }), "daily_limit");
  assert.equal(mayFollowUp({ optedOut: false, sentToBuyer30d: 1, sentTodayByCreator: 4, cap: 5 }), "ok");
  assert.equal(spacingMs(0), 20_000);
  assert.equal(spacingMs(1), 45_000);
});

test("textes", () => {
  const t = followUpText("abandoned", { buyerName: "Awa Koné", creatorName: "Moussa", title: "Guide", link: "https://x/p/g" });
  assert.match(t, /^Bonjour Awa, c'est Moussa\./);
  assert.match(t, /https:\/\/x\/p\/g/);
  assert.match(t, /STOP/);
  assert.doesNotMatch(followUpText("thanks", { buyerName: null, creatorName: "M", title: "G", link: "https://x" }), /https:/);
});

test("signature OpenWA", async () => {
  const secret = await webhookSecret("secret-du-serveur-assez-long", "sess-1");
  assert.equal(secret, createHmac("sha256", "secret-du-serveur-assez-long").update("openwa-webhook:sess-1").digest("hex"));
  const body = '{"event":"message.received"}';
  const good = "sha256=" + createHmac("sha256", secret).update(body).digest("hex");
  assert.equal(await verifyOpenWaSignature(body, good, secret), true);
  assert.equal(await verifyOpenWaSignature(body + " ", good, secret), false);
  assert.equal(await verifyOpenWaSignature(body, null, secret), false);
});

test("sessionNameFor", () => {
  assert.equal(sessionNameFor("0A941DAC-a965-45e7-b318-74ae8be134f0"), "mk-0a941daca96545e7");
});
