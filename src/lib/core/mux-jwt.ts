// Jetons de lecture signés Mux (RS256), sans dépendance : Web Crypto seulement.
// La clé fournie par Mux est un PEM RSA (PKCS#1) encodé en base64 ; Web Crypto attend du PKCS#8.
import { fromBase64, fromUtf8, toBase64Url, utf8 } from "./encoding.ts";

function derLength(len: number): number[] {
  if (len < 0x80) return [len];
  const bytes: number[] = [];
  while (len > 0) {
    bytes.unshift(len & 0xff);
    len >>= 8;
  }
  return [0x80 | bytes.length, ...bytes];
}

function der(tag: number, content: Uint8Array): Uint8Array {
  const len = derLength(content.length);
  const out = new Uint8Array(1 + len.length + content.length);
  out[0] = tag;
  out.set(len, 1);
  out.set(content, 1 + len.length);
  return out;
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

/** Enveloppe une clé RSA PKCS#1 (DER) dans une structure PKCS#8. */
export function pkcs1ToPkcs8(pkcs1: Uint8Array): Uint8Array<ArrayBuffer> {
  const version = new Uint8Array([0x02, 0x01, 0x00]);
  // AlgorithmIdentifier : rsaEncryption (1.2.840.113549.1.1.1) + NULL
  const algo = new Uint8Array([0x30, 0x0d, 0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01, 0x05, 0x00]);
  return der(0x30, concat(version, algo, der(0x04, pkcs1))) as Uint8Array<ArrayBuffer>;
}

export function pemToDer(pem: string): { der: Uint8Array<ArrayBuffer>; pkcs1: boolean } {
  const pkcs1 = pem.includes("BEGIN RSA PRIVATE KEY");
  const body = pem.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  return { der: fromBase64(body), pkcs1 };
}

/** Accepte la clé telle que Mux la donne (base64 d'un PEM) ou directement le PEM. */
export async function importMuxKey(keyBase64OrPem: string): Promise<CryptoKey> {
  const pem = keyBase64OrPem.includes("-----BEGIN") ? keyBase64OrPem : fromUtf8(fromBase64(keyBase64OrPem));
  const { der: raw, pkcs1 } = pemToDer(pem);
  const pkcs8 = pkcs1 ? pkcs1ToPkcs8(raw) : raw;
  return crypto.subtle.importKey("pkcs8", pkcs8, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
}

export type MuxAudience = "v" | "t" | "g" | "s";

export async function signMuxToken(opts: {
  playbackId: string;
  keyId: string;
  privateKey: string;
  audience?: MuxAudience;
  expiresInSeconds?: number;
  nowSeconds?: number;
}): Promise<string> {
  const now = opts.nowSeconds ?? Math.floor(Date.now() / 1000);
  const header = { alg: "RS256", typ: "JWT", kid: opts.keyId };
  const claims = { sub: opts.playbackId, aud: opts.audience ?? "v", exp: now + (opts.expiresInSeconds ?? 3600), kid: opts.keyId };
  const input = `${toBase64Url(utf8(JSON.stringify(header)))}.${toBase64Url(utf8(JSON.stringify(claims)))}`;
  const key = await importMuxKey(opts.privateKey);
  const sig = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, utf8(input)));
  return `${input}.${toBase64Url(sig)}`;
}
