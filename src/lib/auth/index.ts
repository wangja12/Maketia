import "server-only";
import { cookies } from "next/headers";
import { one, q } from "../db/index.ts";
import { env, envOptional, siteUrl } from "../env.ts";
import { signToken, verifyToken, type TokenPayload } from "../core/tokens.ts";
import { toBase64Url, utf8 } from "../core/encoding.ts";
import { isEmail } from "../core/validation.ts";
import { sendMail, mailConfigured } from "../services/email.ts";

/**
 * Connexion sans mot de passe : un lien à usage unique envoyé par e-mail, valable 15 minutes,
 * puis un cookie de session signé (HMAC) valable 30 jours.
 */

const SESSION_COOKIE = "mk_session";
const SESSION_DAYS = 30;
const LINK_MINUTES = 15;

export interface SessionUser {
  id: string;
  email: string;
}

interface SessionClaims extends TokenPayload {
  u: string;
  e: string;
}

function sessionSecret(): string {
  return env("SESSION_SECRET");
}

export function safeNextPath(next: string | null | undefined, fallback = "/tableau-de-bord"): string {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : fallback;
}

async function sha256(text: string): Promise<string> {
  return toBase64Url(new Uint8Array(await crypto.subtle.digest("SHA-256", utf8(text))));
}

/** Envoie un lien de connexion. Renvoie toujours le même message, que l'adresse soit connue ou non. */
export async function requestLoginLink(rawEmail: string, next: string): Promise<{ ok: boolean; message: string }> {
  const email = rawEmail.trim().toLowerCase();
  if (!isEmail(email)) return { ok: false, message: "Cette adresse e-mail ne semble pas valide." };
  if (!mailConfigured()) {
    return { ok: false, message: "La connexion par e-mail n'est pas encore ouverte. Utilise « Continuer avec Google »." };
  }

  // Limite simple : 5 liens par adresse et par heure.
  const recent = await one<{ n: number }>`
    select count(*)::int as n from login_tokens where email = ${email} and created_at > now() - interval '1 hour'`;
  if ((recent?.n ?? 0) >= 5) return { ok: false, message: "Trop de demandes pour cette adresse. Réessaie dans une heure." };

  const token = toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
  const expires = new Date(Date.now() + LINK_MINUTES * 60_000);
  await q`delete from login_tokens where expires_at < now()`;
  await q`insert into login_tokens (token_hash, email, next_path, expires_at)
          values (${await sha256(token)}, ${email}, ${safeNextPath(next)}, ${expires.toISOString()})`;

  const link = `${siteUrl()}/auth/verifier?t=${encodeURIComponent(token)}`;
  await sendMail({
    to: email,
    subject: "Ton lien de connexion à Maketia",
    text: `Bonjour,\n\nVoici ton lien pour te connecter à Maketia. Il est valable ${LINK_MINUTES} minutes et ne sert qu'une fois :\n\n${link}\n\nSi tu n'as rien demandé, ignore cet e-mail.`,
  });
  return { ok: true, message: "C'est envoyé." };
}

/** Consomme un lien de connexion. Renvoie l'adresse et la page de retour, ou null si le lien n'est plus valable. */
export async function consumeLoginLink(token: string): Promise<{ user: SessionUser; next: string } | null> {
  if (!token) return null;
  const row = await one<{ email: string; next_path: string }>`
    delete from login_tokens where token_hash = ${await sha256(token)} and expires_at > now()
    returning email, next_path`;
  if (!row) return null;
  const user = await ensureProfile(row.email);
  return { user, next: safeNextPath(row.next_path) };
}

/** Ouvre une session pour une adresse déjà vérifiée (par exemple par Google). */
export async function loginWithVerifiedEmail(email: string): Promise<SessionUser> {
  const user = await ensureProfile(email.trim().toLowerCase());
  await startSession(user);
  return user;
}

/** Crée le compte à la première connexion. L'adresse de OWNER_EMAIL devient le propriétaire de la plateforme. */
async function ensureProfile(email: string): Promise<SessionUser> {
  const owner = (envOptional("OWNER_EMAIL") ?? "").trim().toLowerCase();
  const isOwner = owner !== "" && owner === email;
  const row = await one<{ id: string; email: string }>`
    insert into profiles (email, is_platform_owner, payment_mode)
    values (${email}, ${isOwner}, ${isOwner ? "platform" : "subaccount"})
    on conflict (email) do update set email = excluded.email
    returning id, email`;
  if (isOwner) await q`update profiles set is_platform_owner = true, payment_mode = 'platform' where id = ${row!.id}`;
  return { id: row!.id, email: row!.email };
}

export async function startSession(user: SessionUser): Promise<void> {
  const exp = Math.floor(Date.now() / 1000) + SESSION_DAYS * 86_400;
  const token = await signToken({ exp, u: user.id, e: user.email } satisfies SessionClaims, sessionSecret());
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: siteUrl().startsWith("https://"),
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 86_400,
  });
}

export async function endSession(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

/** La personne connectée, ou null. */
export async function currentUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token || !process.env.SESSION_SECRET) return null;
  const claims = await verifyToken<SessionClaims>(token, sessionSecret());
  if (!claims || typeof claims.u !== "string" || typeof claims.e !== "string") return null;
  return { id: claims.u, email: claims.e };
}
