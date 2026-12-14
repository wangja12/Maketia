import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanReviewText, defaultReviewName, humanSize, parseRating, sampleLabel } from "../src/lib/core/reviews.ts";

test("nom affiché d'un avis : prénom et initiale, jamais l'e-mail", () => {
  assert.equal(defaultReviewName("awa koné"), "Awa K.");
  assert.equal(defaultReviewName("Moussa"), "Moussa");
  assert.equal(defaultReviewName(""), "Acheteur");
  assert.equal(defaultReviewName(null), "Acheteur");
});

test("texte d'avis nettoyé et borné", () => {
  assert.equal(cleanReviewText("  Très   bien​ !  "), "Très bien !");
  assert.equal(cleanReviewText("a\n\n\n\nb"), "a\n\nb");
  assert.equal(cleanReviewText("x".repeat(900)).length, 800);
});

test("note de 1 à 5 seulement", () => {
  assert.equal(parseRating(5), 5);
  assert.equal(parseRating("3"), 3);
  assert.equal(parseRating(0), null);
  assert.equal(parseRating(4.5), null);
});

test("description de l'extrait", () => {
  assert.equal(humanSize(500 * 1024), "500 Ko");
  assert.equal(sampleLabel("extrait.pdf", 1.4 * 1024 * 1024), "PDF · 1,4 Mo");
  assert.equal(sampleLabel(null, 10), null);
});
