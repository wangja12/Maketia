// Signature des webhooks GeniusPay : HMAC-SHA256 en hexadécimal de « horodatage.corps brut ».
import { hmac } from "./tokens.ts";
import { safeEqual, toHex } from "./encoding.ts";

export async function geniusPaySignature(raw: string, timestamp: string, secret: string): Promise<string> {
  return toHex(await hmac(secret, `${timestamp}.${raw}`, "SHA-256"));
}

/** Vrai si la signature correspond et si l'horodatage a moins de 5 minutes (anti-rejeu). */
export async function verifyGeniusPayWebhook(
  raw: string,
  signature: string | null,
  timestamp: string | null,
  secret: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): Promise<boolean> {
  if (!signature || !timestamp || !/^\d+$/.test(timestamp)) return false;
  if (Math.abs(nowSeconds - Number(timestamp)) > 300) return false;
  const expected = await geniusPaySignature(raw, timestamp, secret);
  return safeEqual(signature.replace(/^sha256=/, "").toLowerCase(), expected);
}
