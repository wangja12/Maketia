import { test } from "node:test";
import assert from "node:assert/strict";
import {
  bannerFor, campaignCode, checkAnswers, countdownParts, effectivePrice, fillTags, isDue, parseCheckoutFields, salesCountLabel, spotsLeft,
} from "../src/lib/core/selling.ts";

const now = new Date("2026-12-14T12:00:00Z");

test("prix promo : actif, fini, renouvelé", () => {
  const base = { price_xof: 10000, sale_price_xof: 7000, sale_ends_at: "2026-12-15T00:00:00Z", sale_renew_days: null };
  assert.deepEqual(effectivePrice(base, now), { price: 7000, compareAt: 10000, endsAt: "2026-12-15T00:00:00.000Z" });
  assert.equal(effectivePrice({ ...base, sale_ends_at: "2026-12-10T00:00:00Z" }, now).price, 10000);
  const renewed = effectivePrice({ ...base, sale_ends_at: "2026-12-10T00:00:00Z", sale_renew_days: 3 }, now);
  assert.equal(renewed.price, 7000);
  assert.equal(renewed.endsAt, "2026-12-16T00:00:00.000Z");
  assert.equal(effectivePrice({ ...base, sale_price_xof: 12000 }, now).price, 10000);
  assert.equal(effectivePrice({ ...base, sale_ends_at: null }, now).endsAt, null);
});

test("balises du message après achat", () => {
  assert.equal(fillTags("Merci {prenom} pour {produit} !", { name: "Awa Koné", product: "Excel", email: "a@b.c" }), "Merci Awa pour Excel!");
  assert.equal(fillTags("Bonjour {prenom}, ton lien : {lien}", { name: null, product: "X", email: "a@b.c", link: "https://x" }), "Bonjour, ton lien : https://x");
});

test("questions au paiement", () => {
  const f = parseCheckoutFields([{ label: "Ton WhatsApp", type: "tel", required: true }, { label: "" }, { label: "Ta ville" }, { label: "a" }, { label: "b" }]);
  assert.equal(f.length, 3);
  assert.deepEqual(f.map((x) => x.id), ["q1", "q2", "q3"]);
  assert.deepEqual(checkAnswers(f, { q1: "07 07 00 00 00", q2: "Abidjan" }), { ok: true, answers: { "Ton WhatsApp": "07 07 00 00 00", "Ta ville": "Abidjan" } });
  assert.equal(checkAnswers(f, { q2: "Abidjan" }).ok, false);
  assert.equal(checkAnswers(f, { q1: "abc" }).ok, false);
  assert.deepEqual(checkAnswers([], {}), { ok: true, answers: null });
});

test("bannière et compte à rebours", () => {
  const sale = effectivePrice({ price_xof: 10000, sale_price_xof: 7000, sale_ends_at: "2026-12-15T00:00:00Z", sale_renew_days: null }, now);
  assert.equal(bannerFor({ text: "Promo", untilSaleEnd: true }, sale, now)?.endsAt, "2026-12-15T00:00:00.000Z");
  assert.equal(bannerFor({ text: "Promo", endsAt: "2026-12-01T00:00:00Z" }, sale, now), null);
  assert.equal(bannerFor({ text: "" }, sale, now), null);
  assert.deepEqual(countdownParts("2026-12-15T13:01:05Z", now.getTime()), { d: 1, h: 1, m: 1, s: 5 });
  assert.equal(countdownParts("2026-12-14T11:00:00Z", now.getTime()), null);
});

test("limite de ventes et nombre affiché", () => {
  assert.equal(spotsLeft(null, 3), null);
  assert.equal(spotsLeft(10, 3), 7);
  assert.equal(spotsLeft(10, 12), 0);
  assert.equal(salesCountLabel(762, "rounded"), "500+ acheteurs");
  assert.equal(salesCountLabel(9, "exact"), null);
  assert.equal(salesCountLabel(42, "hidden"), null);
  assert.match(salesCountLabel(1200, "exact")!, /1.200 acheteurs/);
});

test("campagnes et délais", () => {
  assert.equal(campaignCode("Pub TikTok Décembre !"), "pub-tiktok-decembre");
  assert.equal(isDue(new Date("2026-12-13T12:00:00Z"), 24, now), true);
  assert.equal(isDue(new Date("2026-12-14T11:00:00Z"), 24, now), false);
  assert.equal(isDue(new Date("2026-11-01T12:00:00Z"), 24, now), false);
});
