import "server-only";
// Clés d'accès : défi signé dans un cookie de 5 minutes, puis vérification avec src/lib/core/webauthn.ts.
import { cookies } from "next/headers";
import { one, q } from "../db/index.ts";
import { env, siteUrl } from "../env.ts";
import { signToken, verifyToken } from "../core/tokens.ts";
import { fromBase64Url, toBase64Url, utf8 } from "../core/encoding.ts";
import { checkCeremony, parseAttestation, parseAuthData, sha256, verifySignature } from "../core/webauthn.ts";
import { startSession, type SessionUser } from "../auth/index.ts";

const COOKIE = "mk_pk";

export function relyingParty(req: Request): { rpId: string; origin: string } {
  const host = (req.headers.get("x-forwarded-host") ?? new URL(req.url).host).split(",")[0].trim();
  const rpId = host.replace(/:\d+$/, "");
  const secure = !/^(localhost|127\.0\.0\.1)$/.test(rpId);
  return { rpId, origin: `${secure ? "https" : "http"}://${host}` };
}

/** Refuse un appel venu d'un autre site (le navigateur envoie toujours l'origine sur un POST). */
export function sameOrigin(req: Request): boolean {
  return req.headers.get("origin") === relyingParty(req).origin;
}

export async function newChallenge(mode: "register" | "login", userId: string | null): Promise<string> {
  const challenge = toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
  const token = await signToken({ exp: Math.floor(Date.now() / 1000) + 300, c: challenge, m: mode, u: userId }, env("SESSION_SECRET"));
  (await cookies()).set(COOKIE, token, { httpOnly: true, secure: siteUrl().startsWith("https://"), sameSite: "strict", path: "/api/passkey", maxAge: 300 });
  return challenge;
}

async function takeChallenge(mode: "register" | "login"): Promise<{ challenge: string; userId: string | null } | null> {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  store.delete(COOKIE);
  if (!token) return null;
  const c = await verifyToken<{ exp: number; c: string; m: string; u: string | null }>(token, env("SESSION_SECRET"));
  if (!c || c.m !== mode || typeof c.c !== "string") return null;
  return { challenge: c.c, userId: c.u ?? null };
}

export async function finishRegistration(req: Request, user: SessionUser, body: { attestationObject: string; clientDataJSON: string; name?: string }): Promise<string | null> {
  const ch = await takeChallenge("register");
  if (!ch || ch.userId !== user.id) return "La demande a expiré. Recommence.";
  const { rpId, origin } = relyingParty(req);
  let auth;
  try {
    auth = parseAttestation(fromBase64Url(body.attestationObject));
  } catch {
    return "Réponse du téléphone illisible.";
  }
  const problem = await checkCeremony({ clientDataB64: body.clientDataJSON, authData: auth, type: "webauthn.create", challenge: ch.challenge, origin, rpId });
  if (problem || !auth.credentialId || !auth.publicKey) return "La clé n'a pas pu être vérifiée.";
  const name = (body.name ?? "").trim().slice(0, 60) || "Clé d'accès";
  await q`
    insert into passkeys (profile_id, credential_id, public_key, sign_count, name)
    values (${user.id}, ${toBase64Url(auth.credentialId)}, ${toBase64Url(auth.publicKey)}, ${auth.signCount}, ${name})
    on conflict (credential_id) do nothing`;
  return null;
}

export async function finishLogin(req: Request, body: { id: string; authenticatorData: string; clientDataJSON: string; signature: string }): Promise<SessionUser | null> {
  const ch = await takeChallenge("login");
  if (!ch) return null;
  const pk = await one<{ id: string; profile_id: string; public_key: string; sign_count: string | number; email: string }>`
    select k.id, k.profile_id, k.public_key, k.sign_count, p.email from passkeys k join profiles p on p.id = k.profile_id
    where k.credential_id = ${body.id}`;
  if (!pk) return null;
  const { rpId, origin } = relyingParty(req);
  try {
    const authBytes = fromBase64Url(body.authenticatorData);
    const auth = parseAuthData(authBytes);
    const problem = await checkCeremony({ clientDataB64: body.clientDataJSON, authData: auth, type: "webauthn.get", challenge: ch.challenge, origin, rpId });
    if (problem) return null;
    const signed = new Uint8Array([...authBytes, ...(await sha256(fromBase64Url(body.clientDataJSON)))]);
    if (!(await verifySignature(fromBase64Url(pk.public_key), fromBase64Url(body.signature), signed))) return null;
    // Compteur : une clé recopiée renverrait un compteur déjà vu.
    const stored = Number(pk.sign_count);
    if (auth.signCount > 0 && stored > 0 && auth.signCount <= stored) return null;
    await q`update passkeys set sign_count = ${auth.signCount}, last_used_at = now() where id = ${pk.id}`;
  } catch {
    return null;
  }
  const user = { id: pk.profile_id, email: pk.email };
  await startSession(user);
  return user;
}

export function userHandle(userId: string): string {
  return toBase64Url(utf8(userId));
}
