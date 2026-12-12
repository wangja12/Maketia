// Jetons signés (HMAC-SHA256) pour les liens de téléchargement qui expirent.
import { fromBase64Url, fromUtf8, safeEqual, toBase64Url, utf8 } from "./encoding.ts";

async function hmacKey(secret: string, hash: "SHA-256" | "SHA-512") {
  if (!secret || secret.length < 16) throw new Error("Secret de signature trop court.");
  return crypto.subtle.importKey("raw", utf8(secret), { name: "HMAC", hash }, false, ["sign"]);
}

export async function hmac(secret: string, data: string, hash: "SHA-256" | "SHA-512" = "SHA-256"): Promise<Uint8Array> {
  const key = await hmacKey(secret, hash);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, utf8(data)));
}

export interface TokenPayload {
  /** Date d'expiration, en secondes depuis l'époque Unix. */
  exp: number;
  [k: string]: unknown;
}

export async function signToken(payload: TokenPayload, secret: string): Promise<string> {
  const body = toBase64Url(utf8(JSON.stringify(payload)));
  const sig = toBase64Url(await hmac(secret, body));
  return `${body}.${sig}`;
}

export async function verifyToken<T extends TokenPayload>(
  token: string,
  secret: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): Promise<T | null> {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expected = toBase64Url(await hmac(secret, body));
  if (!safeEqual(sig, expected)) return null;
  let payload: T;
  try {
    payload = JSON.parse(fromUtf8(fromBase64Url(body))) as T;
  } catch {
    return null;
  }
  if (typeof payload.exp !== "number" || payload.exp < nowSeconds) return null;
  return payload;
}
