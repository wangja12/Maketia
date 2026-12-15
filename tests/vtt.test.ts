import { test } from "node:test";
import assert from "node:assert/strict";
import { vttToText } from "../src/lib/core/vtt.ts";

test("sous-titres : texte seul", () => {
  const v = "WEBVTT\n\n1\n00:00:01.000 --> 00:00:03.000\n<v Awa>Bonjour à tous</v>\n\n2\n00:00:03.000 --> 00:00:05.000\nOn commence.\n";
  assert.equal(vttToText(v), "Bonjour à tous On commence.");
});
