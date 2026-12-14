import { test } from "node:test";
import assert from "node:assert/strict";
import {
  cleanId,
  fbcFromClickId,
  ga4Event,
  isGoogleAdsConversion,
  isGoogleTagId,
  isMetaPixelId,
  isTikTokPixelId,
  metaEvent,
  normPhoneDigits,
  parseAdContext,
  sha256Hex,
  tiktokEvent,
} from "../src/lib/core/adtracking.ts";

test("identifiants de pixel : seuls les formats attendus passent (rien d'autre n'entre dans la page)", () => {
  assert.ok(isMetaPixelId("123456789012345"));
  assert.ok(!isMetaPixelId("12345'); alert(1)//"));
  assert.ok(isTikTokPixelId("C4ABCDEF1234567890XY"));
  assert.ok(isGoogleTagId("G-ABC123XYZ") && isGoogleTagId("AW-123456789"));
  assert.ok(!isGoogleTagId("G-<script>"));
  assert.ok(isGoogleAdsConversion("AW-123456789/AbC_dEf-12"));
  assert.equal(cleanId(" 1234 5678 90 ", isMetaPixelId), "1234567890");
  assert.equal(cleanId("", isMetaPixelId), null);
  assert.equal(cleanId("abc", isMetaPixelId), false);
  assert.equal(cleanId("c4abcdef1234567890xy", isTikTokPixelId, true), "C4ABCDEF1234567890XY");
});

test("contexte publicitaire gardé seulement avec l'accord du visiteur", () => {
  assert.equal(parseAdContext({ consent: false, fbp: "fb.1.1.2" }, {}), null);
  assert.equal(parseAdContext(null, {}), null);
  const c = parseAdContext({ consent: true, fbp: "fb.1.1700000000.123", gaClientId: "123456.789012", url: "https://x.com/p/a", evil: "<x>" }, { ip: "1.2.3.4", ua: "UA" });
  assert.deepEqual(c, { fbp: "fb.1.1700000000.123", gaClientId: "123456.789012", url: "https://x.com/p/a", ip: "1.2.3.4", ua: "UA" });
  assert.deepEqual(parseAdContext({ consent: true, fbp: "<script>" }, {}), {});
});

test("téléphone au format des régies", () => {
  assert.equal(normPhoneDigits("07 07 00 00 00"), "2250707000000");
  assert.equal(normPhoneDigits("+225 07 07 00 00 00"), "2250707000000");
  assert.equal(normPhoneDigits("0022507070000 00"), "2250707000000");
  assert.equal(normPhoneDigits("12"), null);
  assert.equal(fbcFromClickId("IwAR1abcdefghij", 1700000000000), "fb.1.1700000000000.IwAR1abcdefghij");
  assert.equal(fbcFromClickId("bad id!", 1), null);
});

test("événements d'achat : données hachées, même identifiant que le pixel", async () => {
  const conv = { eventId: "MK-A", eventTime: 1, valueXof: 5000, productId: "p1", productName: "Guide", email: " A@B.CI ", phone: "0707000000", ctx: { fbp: "fb.1.2.3", ttclid: "t", vid: "v" } };
  const m = await metaEvent(conv);
  assert.equal(m.event_id, "MK-A");
  assert.deepEqual(m.user_data.em, [await sha256Hex("a@b.ci")]);
  assert.deepEqual(m.user_data.ph, [await sha256Hex("2250707000000")]);
  assert.equal(m.custom_data.value, 5000);
  const t = await tiktokEvent(conv);
  assert.equal(t.user.email, await sha256Hex("a@b.ci"));
  assert.equal(t.user.ttclid, "t");
  assert.equal(ga4Event(conv), null);
  assert.equal(ga4Event({ ...conv, ctx: { gaClientId: "1.2" } })?.events[0].params.transaction_id, "MK-A");
});
