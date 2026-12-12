// Vérification des webhooks Mux : en-tête mux-signature = "t=<horodatage>,v1=<hmac>",
// où hmac = HMAC-SHA256("<horodatage>.<corps brut>", secret du webhook), en hexadécimal.
import { safeEqual, toHex } from "./encoding.ts";
import { hmac } from "./tokens.ts";

export async function verifyMuxSignature(
  rawBody: string,
  header: string | null | undefined,
  secret: string,
  nowSeconds = Math.floor(Date.now() / 1000),
  toleranceSeconds = 300,
): Promise<boolean> {
  if (!header) return false;
  const parts = Object.fromEntries(
    header.split(",").map((kv) => {
      const i = kv.indexOf("=");
      return [kv.slice(0, i).trim(), kv.slice(i + 1).trim()];
    }),
  );
  const t = Number(parts.t);
  const v1 = parts.v1;
  if (!Number.isFinite(t) || !v1) return false;
  if (Math.abs(nowSeconds - t) > toleranceSeconds) return false;
  const expected = toHex(await hmac(secret, `${t}.${rawBody}`, "SHA-256"));
  return safeEqual(v1, expected);
}
