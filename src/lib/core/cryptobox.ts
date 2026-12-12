// Chiffrement AES-256-GCM des secrets stockés en base (ex. clé Paystack d'un créateur).
import { fromBase64, fromBase64Url, fromUtf8, toBase64Url, utf8 } from "./encoding.ts";

async function importKey(base64Key: string) {
  const raw = fromBase64(base64Key);
  if (raw.length !== 32) throw new Error("ENCRYPTION_KEY doit faire 32 octets encodés en base64.");
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}

export async function encryptSecret(plain: string, base64Key: string): Promise<string> {
  const key = await importKey(base64Key);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, utf8(plain)));
  return `v1.${toBase64Url(iv)}.${toBase64Url(ct)}`;
}

export async function decryptSecret(boxed: string, base64Key: string): Promise<string> {
  const [v, ivPart, ctPart] = boxed.split(".");
  if (v !== "v1" || !ivPart || !ctPart) throw new Error("Format de secret chiffré inconnu.");
  const key = await importKey(base64Key);
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromBase64Url(ivPart) }, key, fromBase64Url(ctPart));
  return fromUtf8(new Uint8Array(pt));
}
