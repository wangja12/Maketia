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
  assert.equal(sessionNameFor("0A941DAC-a965-45e7-b318-74ae8be134f0"), "mk-0a941daca96545e7b31874ae8be134f0");
  // Deux créateurs dont les identifiants commencent pareil ont deux sessions différentes.
  assert.notEqual(sessionNameFor("0a941dac-a965-45e7-b318-74ae8be134f0"), sessionNameFor("0a941dac-a965-45e7-b318-74ae8be134f1"));
  assert.throws(() => sessionNameFor("../../admin"));
});

import { maskPhone, senderFor, sessionTransition } from "../src/lib/core/wa-followup.ts";

test("deux créateurs côte à côte : chaque message part du numéro du vendeur, jamais de l'autre", () => {
  const awa = { id: "c-awa", sessionId: "s-awa", status: "ready", followups: true };
  const moussa = { id: "c-moussa", sessionId: "s-moussa", status: "ready", followups: true };
  const creators = new Map([[awa.id, awa], [moussa.id, moussa]]);
  const items = [
    { id: "q1", creatorId: "c-awa", orderCreatorId: "c-awa", kind: "abandoned", bought: false },
    { id: "q2", creatorId: "c-moussa", orderCreatorId: "c-moussa", kind: "thanks", bought: false },
    { id: "q3", creatorId: "c-awa", orderCreatorId: "c-moussa", kind: "failed", bought: false },
  ];
  assert.deepEqual(senderFor(items[0], creators.get(items[0].creatorId)), { send: "s-awa" });
  assert.deepEqual(senderFor(items[1], creators.get(items[1].creatorId)), { send: "s-moussa" });
  assert.deepEqual(senderFor(items[2], creators.get(items[2].creatorId)), { skip: "vente d'un autre créateur" });
  // Même si on passe le mauvais créateur, rien ne part.
  assert.deepEqual(senderFor(items[0], moussa), { skip: "créateur introuvable" });
});

test("numéro pas prêt, relances coupées, délié, déjà acheté", () => {
  const base = { id: "c", sessionId: "s", status: "ready", followups: true };
  const it = { id: "q", creatorId: "c", orderCreatorId: "c", kind: "abandoned", bought: false };
  assert.deepEqual(senderFor(it, { ...base, status: "disconnected" }), { wait: "numéro pas prêt" });
  assert.deepEqual(senderFor(it, { ...base, followups: false }), { skip: "relances coupées" });
  assert.deepEqual(senderFor(it, { ...base, sessionId: null }), { skip: "numéro délié" });
  assert.deepEqual(senderFor({ ...it, bought: true }, base), { skip: "acheté entre-temps" });
  assert.deepEqual(senderFor({ ...it, kind: "thanks", bought: true }, base), { send: "s" });
});

test("numéro déjà relié à un autre compte, ou déconnecté", () => {
  assert.deepEqual(sessionTransition({ status: "qr_ready" }, { status: "ready", phone: "2250707000000" }, true), { status: "duplicate", alert: "duplicate", logout: true });
  assert.deepEqual(sessionTransition({ status: "qr_ready" }, { status: "ready", phone: "2250707000000" }, false), { status: "ready", alert: null, logout: false });
  assert.deepEqual(sessionTransition({ status: "ready" }, { status: "disconnected", phone: null }, false), { status: "disconnected", alert: "disconnected", logout: false });
  // Pas de deuxième alerte si le numéro était déjà déconnecté.
  assert.deepEqual(sessionTransition({ status: "disconnected" }, { status: "disconnected", phone: null }, false).alert, null);
});

test("maskPhone", () => {
  assert.equal(maskPhone("2250707123456"), "225•••56");
  assert.equal(maskPhone(null), "•••");
});

test("un événement signé pour la session d'un créateur n'est pas accepté pour celle d'un autre", async () => {
  const server = "secret-du-serveur-assez-long";
  const secretA = await webhookSecret(server, "session-awa");
  const secretB = await webhookSecret(server, "session-moussa");
  assert.notEqual(secretA, secretB);
  const body = '{"event":"message.received","sessionId":"session-moussa","data":{"body":"STOP"}}';
  const signedWithA = "sha256=" + createHmac("sha256", secretA).update(body).digest("hex");
  assert.equal(await verifyOpenWaSignature(body, signedWithA, secretB), false);
  assert.equal(await verifyOpenWaSignature(body, "sha256=" + createHmac("sha256", secretB).update(body).digest("hex"), secretB), true);
});
