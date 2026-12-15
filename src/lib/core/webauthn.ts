// Clés d'accès (passkeys, norme WebAuthn), vérifiées sans bibliothèque externe (tests/webauthn.test.ts).
// La clé reste dans le téléphone et se déverrouille par l'empreinte ou le visage : rien à retenir, aucun SMS.
import { fromBase64Url, fromUtf8, toBase64Url, utf8 } from "./encoding.ts";

// --- CBOR (format binaire utilisé par WebAuthn), juste ce qu'il faut ---------------------------------------
type Cbor = number | bigint | string | Uint8Array | boolean | null | undefined | Cbor[] | Map<Cbor, Cbor>;

export function cborDecode(bytes: Uint8Array): { value: Cbor; length: number } {
  let pos = 0;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const readLen = (info: number): number => {
    if (info < 24) return info;
    if (info === 24) return bytes[pos++];
    if (info === 25) { const v = view.getUint16(pos); pos += 2; return v; }
    if (info === 26) { const v = view.getUint32(pos); pos += 4; return v; }
    if (info === 27) { const v = Number(view.getBigUint64(pos)); pos += 8; return v; }
    throw new Error("CBOR : longueur indéfinie non prise en charge");
  };
  const item = (depth: number): Cbor => {
    if (depth > 16 || pos >= bytes.length) throw new Error("CBOR invalide");
    const b = bytes[pos++];
    const major = b >> 5, info = b & 31;
    switch (major) {
      case 0: return readLen(info);
      case 1: return -1 - readLen(info);
      case 2: { const n = readLen(info); const v = bytes.slice(pos, pos + n); if (v.length !== n) throw new Error("CBOR tronqué"); pos += n; return v; }
      case 3: { const n = readLen(info); const v = fromUtf8(bytes.slice(pos, pos + n)); pos += n; return v; }
      case 4: { const n = readLen(info); const a: Cbor[] = []; for (let i = 0; i < n; i++) a.push(item(depth + 1)); return a; }
      case 5: { const n = readLen(info); const m = new Map<Cbor, Cbor>(); for (let i = 0; i < n; i++) { const k = item(depth + 1); m.set(k, item(depth + 1)); } return m; }
      case 6: readLen(info); return item(depth + 1);
      case 7:
        if (info === 20) return false;
        if (info === 21) return true;
        if (info === 22) return null;
        if (info === 23) return undefined;
        throw new Error("CBOR : valeur non prise en charge");
      default: throw new Error("CBOR invalide");
    }
  };
  const value = item(0);
  return { value, length: pos };
}

// --- Données de l'authentificateur ------------------------------------------------------------------------
export interface AuthData {
  rpIdHash: Uint8Array;
  userPresent: boolean;
  userVerified: boolean;
  signCount: number;
  credentialId?: Uint8Array;
  publicKey?: Uint8Array; // clé COSE, octets bruts
}

export function parseAuthData(a: Uint8Array): AuthData {
  if (a.length < 37) throw new Error("authData trop court");
  const flags = a[32];
  const signCount = new DataView(a.buffer, a.byteOffset + 33, 4).getUint32(0);
  const out: AuthData = { rpIdHash: a.slice(0, 32), userPresent: !!(flags & 1), userVerified: !!(flags & 4), signCount };
  if (flags & 0x40) {
    let p = 37 + 16; // aaguid
    const idLen = (a[p] << 8) | a[p + 1];
    p += 2;
    out.credentialId = a.slice(p, p + idLen);
    p += idLen;
    const { length } = cborDecode(a.subarray(p));
    out.publicKey = a.slice(p, p + length);
  }
  return out;
}

export function parseAttestation(attestationObject: Uint8Array): AuthData {
  const { value } = cborDecode(attestationObject);
  if (!(value instanceof Map)) throw new Error("attestation invalide");
  const authData = value.get("authData");
  if (!(authData instanceof Uint8Array)) throw new Error("authData manquant");
  return parseAuthData(authData);
}

// --- Clés publiques COSE → WebCrypto ----------------------------------------------------------------------
export type CoseAlg = -7 | -8 | -257;

export function coseToJwk(cose: Uint8Array): { alg: CoseAlg; jwk: JsonWebKey } {
  const { value } = cborDecode(cose);
  if (!(value instanceof Map)) throw new Error("clé COSE invalide");
  const kty = value.get(1), alg = value.get(3);
  const b = (k: number) => {
    const v = value.get(k);
    if (!(v instanceof Uint8Array)) throw new Error("clé COSE incomplète");
    return toBase64Url(v);
  };
  if (kty === 2 && alg === -7) return { alg: -7, jwk: { kty: "EC", crv: "P-256", x: b(-2), y: b(-3), ext: true } };
  if (kty === 1 && alg === -8) return { alg: -8, jwk: { kty: "OKP", crv: "Ed25519", x: b(-2), ext: true } };
  if (kty === 3 && alg === -257) return { alg: -257, jwk: { kty: "RSA", n: b(-1), e: b(-2), ext: true } };
  throw new Error("type de clé non pris en charge");
}

/** Signature ECDSA au format DER (WebAuthn) → format brut r||s (WebCrypto). */
export function derToRaw(der: Uint8Array, size = 32): Uint8Array {
  if (der[0] !== 0x30) throw new Error("signature DER invalide");
  let p = 2;
  if (der[1] & 0x80) p = 2 + (der[1] & 0x7f);
  const part = (): Uint8Array => {
    if (der[p] !== 0x02) throw new Error("signature DER invalide");
    const len = der[p + 1];
    let v = der.slice(p + 2, p + 2 + len);
    p += 2 + len;
    while (v.length > size && v[0] === 0) v = v.slice(1);
    const out = new Uint8Array(size);
    out.set(v, size - v.length);
    return out;
  };
  const r = part(), s = part();
  const raw = new Uint8Array(size * 2);
  raw.set(r, 0);
  raw.set(s, size);
  return raw;
}

export async function verifySignature(cosePublicKey: Uint8Array, signature: Uint8Array, data: Uint8Array): Promise<boolean> {
  const { alg, jwk } = coseToJwk(cosePublicKey);
  const copy = (u: Uint8Array) => new Uint8Array(u) as Uint8Array<ArrayBuffer>;
  if (alg === -7) {
    const key = await crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    return crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, copy(derToRaw(signature)), copy(data));
  }
  if (alg === -8) {
    const key = await crypto.subtle.importKey("jwk", jwk, { name: "Ed25519" }, false, ["verify"]);
    return crypto.subtle.verify({ name: "Ed25519" }, key, copy(signature), copy(data));
  }
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  return crypto.subtle.verify({ name: "RSASSA-PKCS1-v1_5" }, key, copy(signature), copy(data));
}

export async function sha256(b: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", new Uint8Array(b) as Uint8Array<ArrayBuffer>));
}

export interface ClientData { type: string; challenge: string; origin: string }

export function parseClientData(b64: string): ClientData {
  const raw = JSON.parse(fromUtf8(fromBase64Url(b64))) as Partial<ClientData>;
  if (typeof raw.type !== "string" || typeof raw.challenge !== "string" || typeof raw.origin !== "string") throw new Error("clientData invalide");
  return { type: raw.type, challenge: raw.challenge, origin: raw.origin };
}

/** Vérifie le type, le défi et l'origine de clientData, puis l'empreinte du domaine et la présence de l'utilisateur. */
export async function checkCeremony(o: {
  clientDataB64: string;
  authData: AuthData;
  type: "webauthn.create" | "webauthn.get";
  challenge: string;
  origin: string;
  rpId: string;
}): Promise<string | null> {
  const cd = parseClientData(o.clientDataB64);
  if (cd.type !== o.type) return "type";
  if (cd.challenge !== o.challenge) return "défi";
  if (cd.origin !== o.origin) return "origine";
  const expected = await sha256(utf8(o.rpId));
  if (toBase64Url(expected) !== toBase64Url(o.authData.rpIdHash)) return "domaine";
  if (!o.authData.userPresent) return "présence";
  return null;
}
