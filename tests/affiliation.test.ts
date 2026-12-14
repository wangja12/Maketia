import { test } from "node:test";
import assert from "node:assert/strict";
import {
  affiliateCodeFromCookie,
  creatorNetWithAffiliate,
  effectiveAffiliateBps,
  isAffiliateCode,
  newAffiliateCode,
  parsePercentToBps,
  pickMaketiaOffer,
  planRateChange,
  referralBps,
  shareMessage,
  shareOf,
} from "../src/lib/core/affiliation.ts";

test("pourcentage saisi → points de base, dans les limites", () => {
  assert.equal(parsePercentToBps("30"), 3000);
  assert.equal(parsePercentToBps("12,5 %"), 1250);
  assert.equal(parsePercentToBps("4"), null);
  assert.equal(parsePercentToBps("81"), null);
  assert.equal(parsePercentToBps("abc"), null);
  assert.equal(parsePercentToBps("100"), null);
});

test("répartition d'une vente d'affilié", () => {
  assert.deepEqual(creatorNetWithAffiliate(10_000, 700, 3000), { platform: 700, affiliate: 3000, creator: 6300 });
  assert.equal(shareOf(9_999, 3000), 2999);
});

test("baisse de part : préavis seulement si des affiliés ont un lien", () => {
  const now = new Date("2026-12-14T12:00:00Z");
  const cur = { affiliate_bps: 4000, affiliate_bps_next: null, affiliate_bps_next_at: null, affiliate_ends_at: null };
  assert.deepEqual(planRateChange(cur, 5000, true, now), { affiliate_bps: 5000, affiliate_bps_next: null, affiliate_bps_next_at: null });
  assert.deepEqual(planRateChange(cur, 2000, false, now), { affiliate_bps: 2000, affiliate_bps_next: null, affiliate_bps_next_at: null });
  const later = planRateChange(cur, 2000, true, now);
  assert.equal(later.affiliate_bps, 4000);
  assert.equal(later.affiliate_bps_next, 2000);
  assert.equal(new Date(later.affiliate_bps_next_at!).toISOString(), "2026-12-21T12:00:00.000Z");
  const terms = { ...cur, ...later };
  assert.equal(effectiveAffiliateBps(terms, new Date("2026-12-20T00:00:00Z")), 4000);
  assert.equal(effectiveAffiliateBps(terms, new Date("2026-12-22T00:00:00Z")), 2000);
});

test("affiliation fermée après la date de fin", () => {
  const t = { affiliate_bps: 3000, affiliate_bps_next: null, affiliate_bps_next_at: null, affiliate_ends_at: "2026-12-10T00:00:00Z" };
  assert.equal(effectiveAffiliateBps(t, new Date("2026-12-09T00:00:00Z")), 3000);
  assert.equal(effectiveAffiliateBps(t, new Date("2026-12-11T00:00:00Z")), null);
  assert.equal(effectiveAffiliateBps({ ...t, affiliate_bps: null }, new Date("2026-12-01")), null);
});

test("codes de lien et cookie", () => {
  const c = newAffiliateCode();
  assert.ok(isAffiliateCode(c));
  assert.equal(affiliateCodeFromCookie(`a=1; mk_aff=${c}; b=2`), c);
  assert.equal(affiliateCodeFromCookie("mk_aff=<script>"), null);
  assert.equal(affiliateCodeFromCookie(null), null);
});

test("offre Maketia : jamais la même catégorie, jamais déjà achetée, moins chère au départ", () => {
  const cands = [
    { id: "a", price_xof: 5000, category: "marketing", creator_id: "m" },
    { id: "b", price_xof: 2000, category: "argent", creator_id: "m" },
    { id: "c", price_xof: 9000, category: "tech", creator_id: "m" },
  ];
  assert.equal(pickMaketiaOffer(cands, { productId: "x", category: null, seed: "s" }), null);
  for (const seed of ["1", "2", "3", "4"]) {
    const p = pickMaketiaOffer(cands, { productId: "x", category: "marketing", boughtIds: ["c"], seed });
    assert.equal(p?.id, "b");
  }
  assert.equal(pickMaketiaOffer(cands, { productId: "x", category: "tech", maxPriceXof: 3000, seed: "z" })?.id, "b");
  assert.equal(pickMaketiaOffer(cands, { productId: "x", category: "argent", maxPriceXof: 1000, seed: "z" }), null);
});

test("part des offres Maketia : réglable, 40 % par défaut (choix du 14 déc.)", () => {
  assert.equal(referralBps(undefined), 4000);
  assert.equal(referralBps("3000"), 3000);
  assert.equal(referralBps("99999"), 4000);
});

test("message à partager", () => {
  assert.equal(shareMessage("Guide", "Apprends vite.", "https://x/a/abc"), "Je te recommande « Guide ». Apprends vite. Tout est expliqué ici : https://x/a/abc");
  assert.equal(shareMessage("Guide", null, "L"), "Je te recommande « Guide ». Tout est expliqué ici : L");
});
