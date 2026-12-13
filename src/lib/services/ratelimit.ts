import "server-only";
import { one, q } from "../db/index.ts";

async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Adresse IP du visiteur d'après les en-têtes du proxy (Vercel ou Caddy). */
export function clientIp(h: Headers): string {
  return (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "inconnue";
}

/**
 * Compte un envoi et dit s'il dépasse la limite (par exemple 10 par heure et par IP).
 * L'adresse IP n'est pas stockée en clair.
 */
export async function overLimit(bucket: string, key: string, max: number, windowMinutes: number): Promise<boolean> {
  const keyHash = await sha256(`${bucket}:${key}`);
  const row = await one<{ n: number }>`
    select count(*)::int as n from rate_events
    where bucket = ${bucket} and key_hash = ${keyHash} and created_at > now() - make_interval(mins => ${windowMinutes}::int)`;
  if ((row?.n ?? 0) >= max) return true;
  await q`insert into rate_events (bucket, key_hash) values (${bucket}, ${keyHash})`;
  if (Math.random() < 0.02) await q`delete from rate_events where created_at < now() - interval '2 days'`;
  return false;
}
