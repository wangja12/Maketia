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

import { cleanDisplayName, downloadAllowed, refusedName, sampleAllowed } from "../src/lib/core/file-kinds.ts";

test("noms refusés : scripts et faux documents", () => {
  assert.ok(refusedName("photo.scr"));
  assert.ok(refusedName("install.bat"));
  assert.ok(refusedName("Facture.pdf.exe"));
  assert.equal(refusedName("MonAppli.apk"), null);
  assert.equal(refusedName("guide.pdf"), null);
  assert.equal(refusedName("Version 2.1.exe"), null);
});

test("nom affiché sans caractères qui retournent le texte", () => {
  assert.equal(cleanDisplayName("photo‮gpj.exe"), "photogpj.exe");
});

test("téléchargement autorisé selon l'analyse", () => {
  assert.equal(downloadAllowed("app.apk", "ok"), true);
  assert.equal(downloadAllowed("app.apk", "pending"), false);
  assert.equal(downloadAllowed("app.apk", null), false);
  assert.equal(downloadAllowed("pack.zip", "unchecked"), false);
  assert.equal(downloadAllowed("guide.pdf", null), true);
  assert.equal(downloadAllowed("guide.pdf", "blocked"), false);
  assert.equal(downloadAllowed("guide.pdf", "pending"), false);
});

test("extraits gratuits : jamais de logiciel", () => {
  assert.equal(sampleAllowed("chapitre1.pdf"), true);
  assert.equal(sampleAllowed("demo.apk"), false);
  assert.equal(sampleAllowed("pack.zip"), false);
});
