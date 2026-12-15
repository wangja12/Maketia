import "server-only";
// Vérifie le jeton Turnstile côté serveur. Sans TURNSTILE_SECRET_KEY, la vérification est désactivée.
import { envOptional } from "../env.ts";

export async function turnstileOk(token: unknown, ip: string | null): Promise<boolean> {
  const secret = envOptional("TURNSTILE_SECRET_KEY");
  if (!secret) return true;
  if (typeof token !== "string" || !token || token.length > 2048) return false;
  const form = new URLSearchParams({ secret, response: token });
  if (ip) form.set("remoteip", ip);
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: form, signal: AbortSignal.timeout(6_000) });
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    // Cloudflare injoignable : on ne bloque pas une vente pour ça (le pot de miel et la limite par adresse restent).
    return true;
  }
}
