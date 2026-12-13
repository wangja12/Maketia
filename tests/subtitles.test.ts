import { test } from "node:test";
import assert from "node:assert/strict";
import { subtitleProblem, toVtt } from "../src/lib/core/subtitles.ts";

test("sous-titres : SRT converti en VTT", () => {
  const srt = "﻿1\r\n00:00:01,000 --> 00:00:03,500\r\nBonjour\r\n\r\n2\r\n00:00:04,000 --> 00:00:06,000\r\nÇa va ?\r\n";
  assert.equal(toVtt(srt), "WEBVTT\n\n00:00:01.000 --> 00:00:03.500\nBonjour\n\n00:00:04.000 --> 00:00:06.000\nÇa va ?\n");
  const vtt = "WEBVTT\n\n00:01.000 --> 00:02.000\nSalut";
  assert.equal(toVtt(vtt), vtt + "\n");
  assert.equal(subtitleProblem(srt, srt.length), null);
  assert.ok(subtitleProblem("pas de minutage", 10));
  assert.ok(subtitleProblem(srt, 2 * 1024 * 1024));
});
