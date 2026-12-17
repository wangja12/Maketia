// Signature des webhooks Jèko : HMAC-SHA256 en hexadécimal du corps brut, dans l'en-tête Jeko-Signature.
import { hmac } from "./tokens.ts";
import { safeEqual, toHex } from "./encoding.ts";

export async function jekoSignature(raw: string, secret: string): Promise<string> {
  return toHex(await hmac(secret, raw, "SHA-256"));
}

/** Vrai si la signature correspond au corps brut. Un secret absent ou trop court refuse tout. */
export async function verifyJekoWebhook(raw: string, signature: string | null, secret: string | undefined): Promise<boolean> {
  if (!signature || !secret) return false;
  try {
    const expected = await jekoSignature(raw, secret);
    return safeEqual(signature.trim().replace(/^sha256=/, "").toLowerCase(), expected);
  } catch {
    return false;
  }
}
