import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, createVerify, createHmac } from "node:crypto";

import { collectionFee, computeSplit, formatXof, orderTotal, toPaystackAmount, estimatePaymentFee } from "../src/lib/core/money.ts";
import { slugify, uniqueSlug } from "../src/lib/core/slug.ts";
import { normalizePhone, isEmail, parsePriceXof } from "../src/lib/core/validation.ts";
import { pickVariant, evenWeights, decide, twoProportionPValue, normalCdf, hashToUnit } from "../src/lib/core/abtest.ts";
import { signToken, verifyToken } from "../src/lib/core/tokens.ts";
import { verifyPaystackSignature } from "../src/lib/core/paystack-signature.ts";
import { encryptSecret, decryptSecret } from "../src/lib/core/cryptobox.ts";
import { funnel } from "../src/lib/core/analytics.ts";
import { selectRecoverable, recoveryCode } from "../src/lib/core/recovery.ts";
import { generateProposals } from "../src/lib/core/optimizer.ts";
import { parseReply, proposalAlert, proposalCode, saleAlert } from "../src/lib/core/alerts.ts";
import { auditContent, validateShape, userPrompt, type SalesPageContent } from "../src/lib/core/salespage.ts";
import { signMuxToken } from "../src/lib/core/mux-jwt.ts";
import { fromBase64Url, fromUtf8 } from "../src/lib/core/encoding.ts";

test("montants FCFA", () => {
  assert.equal(formatXof(10000), "10 000 FCFA");
  assert.equal(formatXof(1234567), "1 234 567 FCFA");
  assert.equal(toPaystackAmount(1000), 100000);
  assert.deepEqual(computeSplit(10000, 700), { total: 10000, platform: 700, fee: 0, creator: 9300 });
  // Frais de paiement à la charge du créateur : Maketia garde ses 7 % entiers.
  assert.deepEqual(computeSplit(5000, 700, collectionFee(5000)), { total: 5000, platform: 350, fee: 150, creator: 4500 });
  assert.equal(collectionFee(0), 0);
  assert.equal(collectionFee(10000, 150, 0), 150);
  // Jamais une part négative, même pour un tout petit prix.
  assert.deepEqual(computeSplit(100, 700, collectionFee(100)), { total: 100, platform: 7, fee: 93, creator: 0 });
  assert.equal(orderTotal(10000, 3000, true), 13000);
  assert.equal(orderTotal(10000, 3000, false), 10000);
  assert.equal(estimatePaymentFee(10000, "mobile_money"), 195);
  assert.throws(() => toPaystackAmount(10.5));
  assert.throws(() => computeSplit(100, 20000));
});

test("slugs", () => {
  assert.equal(slugify("Bouclier Anti-Arnaque 2027 !"), "bouclier-anti-arnaque-2027");
  assert.equal(slugify("Élève à l'école"), "eleve-a-l-ecole");
  assert.equal(uniqueSlug("", "ab12"), "produit-ab12");
});

test("téléphones et e-mails", () => {
  assert.equal(normalizePhone("07 07 12 34 56"), "+2250707123456");
  assert.equal(normalizePhone("+225 07 07 12 34 56"), "+2250707123456");
  assert.equal(normalizePhone("00221 77 123 45 67"), "+221771234567");
  assert.equal(normalizePhone("0707"), null);
  assert.ok(isEmail("a@b.co"));
  assert.ok(!isEmail("a@b"));
  assert.equal(parsePriceXof("10 000"), 10000);
  assert.throws(() => parsePriceXof("50"));
});

test("répartition A/B déterministe et équilibrée", () => {
  const variants = [
    { id: "A", weight: 50, status: "active" as const },
    { id: "B", weight: 50, status: "active" as const },
  ];
  assert.equal(pickVariant("visiteur-1", variants)?.id, pickVariant("visiteur-1", variants)?.id);
  const counts: Record<string, number> = { A: 0, B: 0 };
  for (let i = 0; i < 10000; i++) counts[pickVariant(`v${i}`, variants)!.id]++;
  assert.ok(Math.abs(counts.A - 5000) < 400, JSON.stringify(counts));
  assert.equal(pickVariant("x", [...variants, { id: "C", weight: 0, status: "winner" as const }])?.id, "C");
  assert.equal(pickVariant("x", [{ id: "A", weight: 50, status: "paused" as const }]), null);
  assert.deepEqual(evenWeights(3), [33, 33, 34]);
  const u = hashToUnit("abc");
  assert.ok(u >= 0 && u < 1);
});

test("statistiques A/B", () => {
  assert.ok(Math.abs(normalCdf(1.96) - 0.975) < 0.001);
  assert.ok(Math.abs(normalCdf(0) - 0.5) < 1e-6);
  const p = twoProportionPValue({ id: "A", visitors: 1000, conversions: 60 }, { id: "B", visitors: 1000, conversions: 30 });
  assert.ok(p < 0.01, String(p));
  const clear = decide([
    { id: "A", visitors: 1000, conversions: 60 },
    { id: "B", visitors: 1000, conversions: 30 },
    { id: "C", visitors: 1000, conversions: 55 },
  ]);
  assert.equal(clear.leaderId, "A");
  assert.deepEqual(clear.losers, ["B"]);
  assert.equal(clear.concluded, false);
  const tooEarly = decide([
    { id: "A", visitors: 100, conversions: 9 },
    { id: "B", visitors: 100, conversions: 1 },
  ]);
  assert.deepEqual(tooEarly.losers, []);
});

test("jetons signés qui expirent", async () => {
  const secret = "un-secret-assez-long-pour-tester";
  const tok = await signToken({ exp: 2000, grant: "g1" }, secret);
  assert.equal((await verifyToken<{ exp: number; grant: string }>(tok, secret, 1000))?.grant, "g1");
  assert.equal(await verifyToken(tok, secret, 3000), null, "expiré");
  assert.equal(await verifyToken(tok, "autre-secret-assez-long-xx", 1000), null, "mauvais secret");
  const [body] = tok.split(".");
  assert.equal(await verifyToken(`${body}.AAAA`, secret, 1000), null, "signature falsifiée");
});

test("signature des webhooks Paystack", async () => {
  const body = JSON.stringify({ event: "charge.success", data: { reference: "ref1" } });
  const secret = "paystack-test-secret-0123456789";
  const sig = createHmac("sha512", secret).update(body).digest("hex");
  assert.ok(await verifyPaystackSignature(body, sig, secret));
  assert.ok(!(await verifyPaystackSignature(body + " ", sig, secret)));
  assert.ok(!(await verifyPaystackSignature(body, null, secret)));
});

test("chiffrement des secrets", async () => {
  const key = Buffer.from(new Uint8Array(32).fill(7)).toString("base64");
  const boxed = await encryptSecret("sk_live_secret", key);
  assert.ok(boxed.startsWith("v1."));
  assert.equal(await decryptSecret(boxed, key), "sk_live_secret");
  const other = Buffer.from(new Uint8Array(32).fill(8)).toString("base64");
  await assert.rejects(() => decryptSecret(boxed, other));
});

test("indicateurs du tunnel", () => {
  const f = funnel(
    [
      { variantId: "A", visitorId: "1", type: "view" },
      { variantId: "A", visitorId: "2", type: "view" },
      { variantId: "A", visitorId: "3", type: "view" },
      { variantId: "A", visitorId: "4", type: "view" },
      { variantId: "A", visitorId: "1", type: "scroll", value: 25 },
      { variantId: "A", visitorId: "1", type: "scroll", value: 75 },
      { variantId: "A", visitorId: "2", type: "scroll", value: 50 },
      { variantId: "A", visitorId: "1", type: "checkout_start" },
      { variantId: "A", visitorId: "2", type: "checkout_start" },
    ],
    [
      { variantId: "A", status: "paid", amount: 13000, bumpIncluded: true },
      { variantId: "A", status: "pending", amount: 10000, bumpIncluded: false },
    ],
  );
  assert.equal(f.visitors, 4);
  assert.deepEqual(f.scroll, { 25: 2, 50: 2, 75: 1, 100: 0 });
  assert.equal(f.paid, 1);
  assert.equal(f.conversionRate, 0.25);
  assert.equal(f.checkoutAbandonRate, 0.5);
  assert.equal(f.earlyBounceRate, 0.5);
  assert.equal(f.bumpTakeRate, 1);
});

test("paniers abandonnés", () => {
  const now = new Date("2026-12-12T12:00:00Z");
  const mk = (id: string, minutesAgo: number, status: "pending" | "paid" = "pending", email = "a@x.ci") => ({
    id,
    productId: "p1",
    buyerEmail: email,
    status,
    createdAt: new Date(now.getTime() - minutesAgo * 60_000),
    recoverySentAt: null,
  });
  const picked = selectRecoverable(
    [mk("trop-tot", 10), mk("ok", 45, "pending", "b@x.ci"), mk("vieux", 60 * 72), mk("deja-paye", 50), mk("paye", 40, "paid")],
    now,
  );
  assert.deepEqual(picked.map((o) => o.id), ["ok"]);
  assert.match(recoveryCode(() => 0), /^RETOUR-AAAA$/);
});

test("propositions d'optimisation", () => {
  const overall = funnel([], []);
  const props = generateProposals({
    productId: "p1",
    productTitle: "Bouclier",
    variants: [
      { id: "a", label: "A", status: "active", visitors: 1000, conversions: 60 },
      { id: "b", label: "B", status: "active", visitors: 1000, conversions: 25 },
    ],
    overall: { ...overall, visitors: 2000, earlyBounceRate: 0.6, checkoutStarts: 100, checkoutAbandonRate: 0.42, paid: 85, bumpTakeRate: 0.02 },
    bumpPrice: 3000,
    hasRecoveryDiscount: false,
    course: { students: 20, fastCompletion: [{ moduleIndex: 2, share: 0.7 }], hasCoachingOffer: false },
  });
  const kinds = props.map((p) => p.kind).sort();
  assert.deepEqual(kinds, ["bump_price", "coaching_upsell", "new_hook", "pause_variants", "recovery_discount"]);
  const pause = props.find((p) => p.kind === "pause_variants")!;
  assert.deepEqual(pause.payload.pause, ["b"]);
  assert.ok(pause.autoApplicable);
  assert.ok(props.filter((p) => p.kind !== "pause_variants").every((p) => !p.autoApplicable));
  assert.equal(props.find((p) => p.kind === "bump_price")!.payload.to, 2100);
});

test("alertes et réponses OUI / NON", () => {
  assert.deepEqual(parseReply("oui 4f2a9c"), { decision: "yes", code: "4F2A9C" });
  assert.deepEqual(parseReply(" Non ABCD12 "), { decision: "no", code: "ABCD12" });
  assert.equal(parseReply("peut-être"), null);
  assert.equal(proposalCode("4f2a9c1e-5b7d-4e8a"), "4F2A9C");
  assert.match(proposalAlert({ id: "4f2a9c1e", message: "Test" }), /OUI 4F2A9C/);
  assert.match(saleAlert({ productTitle: "X", amount: 5000, bump: false, channel: "Wave" }), /5 000 FCFA via Wave/);
});

test("garde-fous des pages IA", () => {
  const page: SalesPageContent = {
    headline: "Protège ton compte WhatsApp",
    subheadline: "En 30 minutes",
    problem: ["Tu as peur des arnaques"],
    promise: "Un guide clair",
    benefits: ["a", "b", "c"],
    contents: ["Module 1"],
    bonus: null,
    guarantee: "Remboursé sous 7 jours si le guide ne t'aide pas",
    faq: [
      { q: "1", a: "1" },
      { q: "2", a: "2" },
      { q: "3", a: "3" },
    ],
    cta: "Je protège mon compte",
  };
  assert.deepEqual(auditContent(page), []);
  assert.deepEqual(validateShape(page), []);
  const bad = { ...page, benefits: ["Déjà 1 200 clients satisfaits", "Lis les témoignages", "Gagnez 500 000 FCFA par mois"] };
  assert.equal(auditContent(bad).length, 3);
  assert.match(userPrompt({ title: "X", type: "file", priceXof: 5000, audience: "a", problem: "b", result: "c" }, "pain"), /Problème/);
});

test("jeton de lecture Mux signé RS256", async () => {
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const pemPkcs1 = privateKey.export({ type: "pkcs1", format: "pem" }).toString();
  const keyB64 = Buffer.from(pemPkcs1).toString("base64");
  const token = await signMuxToken({ playbackId: "PLAY123", keyId: "KEY1", privateKey: keyB64, nowSeconds: 1000, expiresInSeconds: 600 });
  const [h, c, s] = token.split(".");
  const claims = JSON.parse(fromUtf8(fromBase64Url(c)));
  assert.deepEqual(claims, { sub: "PLAY123", aud: "v", exp: 1600, kid: "KEY1" });
  assert.equal(JSON.parse(fromUtf8(fromBase64Url(h))).alg, "RS256");
  const v = createVerify("RSA-SHA256");
  v.update(`${h}.${c}`);
  assert.ok(v.verify(publicKey, Buffer.from(fromBase64Url(s))));
  const pkcs8 = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
  assert.ok(await signMuxToken({ playbackId: "P", keyId: "K", privateKey: pkcs8 }));
});

import { verifyMuxSignature } from "../src/lib/core/mux-webhook.ts";

test("signature des webhooks Mux", async () => {
  const body = '{"type":"video.asset.ready"}';
  const secret = "mux-webhook-secret-123";
  const t = 1_700_000_000;
  const v1 = createHmac("sha256", secret).update(`${t}.${body}`).digest("hex");
  assert.ok(await verifyMuxSignature(body, `t=${t},v1=${v1}`, secret, t + 10));
  assert.ok(!(await verifyMuxSignature(body, `t=${t},v1=${v1}`, secret, t + 1000)), "trop vieux");
  assert.ok(!(await verifyMuxSignature(body + "x", `t=${t},v1=${v1}`, secret, t)));
});

import { geniusPaySignature, verifyGeniusPayWebhook } from "../src/lib/core/geniuspay-signature.ts";

test("webhook GeniusPay : signature valide, falsifiée, ou trop ancienne", async () => {
  const secret = "whsec_sandbox_fixture_0123456789";
  const raw = JSON.stringify({ event: "payment.success", data: { reference: "MTX-TEST" } });
  const now = 1_800_000_000;
  const ts = String(now - 10);
  const sig = await geniusPaySignature(raw, ts, secret);
  assert.equal(await verifyGeniusPayWebhook(raw, sig, ts, secret, now), true);
  assert.equal(await verifyGeniusPayWebhook(raw + " ", sig, ts, secret, now), false);
  assert.equal(await verifyGeniusPayWebhook(raw, sig, String(now - 600), secret, now), false);
  assert.equal(await verifyGeniusPayWebhook(raw, null, ts, secret, now), false);
});
