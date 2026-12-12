// Paystack signe chaque webhook : en-tête x-paystack-signature = HMAC-SHA512(corps brut, clé secrète), en hexadécimal.
import { safeEqual, toHex } from "./encoding.ts";
import { hmac } from "./tokens.ts";

export async function paystackSignature(rawBody: string, secretKey: string): Promise<string> {
  return toHex(await hmac(secretKey, rawBody, "SHA-512"));
}

export async function verifyPaystackSignature(
  rawBody: string,
  signature: string | null | undefined,
  secretKey: string,
): Promise<boolean> {
  if (!signature) return false;
  const expected = await paystackSignature(rawBody, secretKey);
  return safeEqual(signature.toLowerCase(), expected);
}
