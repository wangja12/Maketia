import { test } from "node:test";
import assert from "node:assert/strict";
import { contentTypeFor, fileKind, isApp, isArchive, matchesSignature } from "../src/lib/core/file-kinds.ts";

test("type de fichier selon l'extension", () => {
  assert.equal(fileKind("MonAppli.APK"), "android");
  assert.equal(fileKind("setup.exe"), "windows");
  assert.equal(fileKind("Installer.msi"), "windows");
  assert.equal(fileKind("App.dmg"), "mac");
  assert.equal(fileKind("pack.zip"), "zip");
  assert.equal(fileKind("pack.rar"), "rar");
  assert.equal(fileKind("guide.pdf"), "other");
  assert.ok(isApp("mac") && !isApp("zip"));
  assert.ok(isArchive("rar") && !isArchive("android"));
});

test("type annoncé au téléchargement", () => {
  assert.equal(contentTypeFor("a.apk"), "application/vnd.android.package-archive");
  assert.equal(contentTypeFor("a.xyz", "image/png"), "image/png");
  assert.equal(contentTypeFor("a.xyz"), "application/octet-stream");
});

test("signature du début de fichier", () => {
  const pk = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0]);
  const mz = new Uint8Array([0x4d, 0x5a, 0x90, 0]);
  assert.equal(matchesSignature("app.apk", pk), true);
  assert.equal(matchesSignature("app.exe", mz), true);
  assert.equal(matchesSignature("app.exe", pk), false);
  assert.equal(matchesSignature("pack.rar", new Uint8Array([0x52, 0x61, 0x72, 0x21, 0x1a, 0x07, 0x01])), true);
  assert.equal(matchesSignature("App.dmg", pk), null);
  assert.equal(matchesSignature("x.apk", new Uint8Array([0x50])), false);
});
