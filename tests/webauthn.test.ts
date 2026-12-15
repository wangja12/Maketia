import { test } from "node:test";
import assert from "node:assert/strict";
import { cborDecode, checkCeremony, coseToJwk, derToRaw, parseAttestation, sha256, verifySignature } from "../src/lib/core/webauthn.ts";
import { fromBase64Url, toBase64Url, utf8 } from "../src/lib/core/encoding.ts";

// Petit encodeur CBOR pour fabriquer des données de test.
function enc(v: unknown): number[] {
  const head = (major: number, n: number): number[] => {
    if (n < 24) return [(major << 5) | n];
    if (n < 256) return [(major << 5) | 24, n];
    return [(major << 5) | 25, n >> 8, n & 255];
  };
  if (typeof v === "number") return v >= 0 ? head(0, v) : head(1, -1 - v);
  if (typeof v === "string") { const b = [...utf8(v)]; return [...head(3, b.length), ...b]; }
  if (v instanceof Uint8Array) return [...head(2, v.length), ...v];
  if (v instanceof Map) { const out = head(5, v.size); for (const [k, x] of v) out.push(...enc(k), ...enc(x)); return out; }
  throw new Error("type");
}

function rawToDer(raw: Uint8Array): Uint8Array {
  const int = (b: Uint8Array) => { let i = 0; while (i < b.length - 1 && b[i] === 0) i++; let v = [...b.slice(i)]; if (v[0] & 0x80) v = [0, ...v]; return [0x02, v.length, ...v]; };
  const body = [...int(raw.slice(0, 32)), ...int(raw.slice(32))];
  return new Uint8Array([0x30, body.length, ...body]);
}

test("CBOR : map, octets, texte, négatifs", () => {
  const m = new Map<unknown, unknown>([[1, 2], [3, -7], ["a", new Uint8Array([1, 2])]]);
  const { value } = cborDecode(new Uint8Array(enc(m)));
  assert.ok(value instanceof Map);
  assert.equal((value as Map<unknown, unknown>).get(3), -7);
  assert.deepEqual([...((value as Map<unknown, unknown>).get("a") as Uint8Array)], [1, 2]);
});

test("passkey ES256 : enregistrement puis connexion", async () => {
  const pair = (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"])) as CryptoKeyPair;
  const jwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
  const cose = new Uint8Array(enc(new Map<unknown, unknown>([[1, 2], [3, -7], [-1, 1], [-2, fromBase64Url(jwk.x!)], [-3, fromBase64Url(jwk.y!)]])));
  assert.equal(coseToJwk(cose).alg, -7);

  const rpId = "maketia.africa";
  const rpHash = await sha256(utf8(rpId));
  const credId = new Uint8Array([9, 8, 7, 6]);
  const authReg = new Uint8Array([...rpHash, 0x45, 0, 0, 0, 0, ...new Array(16).fill(0), 0, credId.length, ...credId, ...cose]);
  const att = new Uint8Array(enc(new Map<unknown, unknown>([["fmt", "none"], ["attStmt", new Map()], ["authData", authReg]])));
  const parsed = parseAttestation(att);
  assert.deepEqual([...parsed.credentialId!], [...credId]);
  assert.deepEqual([...parsed.publicKey!], [...cose]);

  const challenge = toBase64Url(new Uint8Array([1, 2, 3, 4]));
  const cdReg = toBase64Url(utf8(JSON.stringify({ type: "webauthn.create", challenge, origin: "https://maketia.africa" })));
  assert.equal(await checkCeremony({ clientDataB64: cdReg, authData: parsed, type: "webauthn.create", challenge, origin: "https://maketia.africa", rpId }), null);
  assert.equal(await checkCeremony({ clientDataB64: cdReg, authData: parsed, type: "webauthn.create", challenge, origin: "https://faux.site", rpId }), "origine");
  assert.equal(await checkCeremony({ clientDataB64: cdReg, authData: parsed, type: "webauthn.create", challenge: "autre", origin: "https://maketia.africa", rpId }), "défi");

  const authGet = new Uint8Array([...rpHash, 0x05, 0, 0, 0, 1]);
  const cdGet = utf8(JSON.stringify({ type: "webauthn.get", challenge, origin: "https://maketia.africa" }));
  const signed = new Uint8Array([...authGet, ...(await sha256(cdGet))]);
  const raw = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, pair.privateKey, signed));
  const der = rawToDer(raw);
  assert.deepEqual([...derToRaw(der)], [...raw]);
  assert.equal(await verifySignature(cose, der, signed), true);
  signed[0] ^= 1;
  assert.equal(await verifySignature(cose, der, signed), false);
});
