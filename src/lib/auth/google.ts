import "server-only";
import { env } from "../env.ts";
import { fromBase64Url, fromUtf8 } from "../core/encoding.ts";

/**
 * Connexion avec Google (OAuth 2.0, flux « code d'autorisation »).
 * On ne garde de Google que l'adresse e-mail vérifiée : le compte Maketia est le même qu'avec le lien par e-mail.
 */

export function googleEnabled(): boolean {
  return !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

export function googleRedirectUri(origin: string): string {
  return `${origin}/auth/google/retour`;
}

export function googleAuthUrl(origin: string, state: string): string {
  const params = new URLSearchParams({
    client_id: env("GOOGLE_CLIENT_ID"),
    redirect_uri: googleRedirectUri(origin),
    response_type: "code",
    scope: "openid email",
    state,
    prompt: "select_account",
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

/** Échange le code contre un jeton et renvoie l'adresse e-mail vérifiée, ou null. */
export async function googleEmailFromCode(code: string, origin: string): Promise<string | null> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: env("GOOGLE_CLIENT_ID"),
      client_secret: env("GOOGLE_CLIENT_SECRET"),
      redirect_uri: googleRedirectUri(origin),
      grant_type: "authorization_code",
    }),
    cache: "no-store",
  });
  if (!res.ok) return null;
  const json = (await res.json().catch(() => null)) as { id_token?: string } | null;
  const idToken = json?.id_token;
  if (!idToken) return null;
  // Le jeton vient directement de Google, par une connexion chiffrée authentifiée avec notre secret :
  // on lit ses informations et on vérifie l'émetteur, le destinataire, l'expiration et l'e-mail vérifié.
  const [, body] = idToken.split(".");
  if (!body) return null;
  let claims: { iss?: string; aud?: string; exp?: number; email?: string; email_verified?: boolean | string };
  try {
    claims = JSON.parse(fromUtf8(fromBase64Url(body)));
  } catch {
    return null;
  }
  const issuerOk = claims.iss === "https://accounts.google.com" || claims.iss === "accounts.google.com";
  const audienceOk = claims.aud === env("GOOGLE_CLIENT_ID");
  const fresh = typeof claims.exp === "number" && claims.exp * 1000 > Date.now();
  const verified = claims.email_verified === true || claims.email_verified === "true";
  if (!issuerOk || !audienceOk || !fresh || !verified || !claims.email) return null;
  return claims.email.trim().toLowerCase();
}
