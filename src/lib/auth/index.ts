import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { one, q } from "../db/index.ts";
import { env, envOptional, siteUrl } from "../env.ts";
import { signToken, verifyToken, type TokenPayload } from "../core/tokens.ts";
import { toBase64Url, utf8 } from "../core/encoding.ts";
import { isEmail } from "../core/validation.ts";
import { sendMail, mailConfigured } from "../services/email.ts";
import { hashPassword, passwordProblem, verifyPassword } from "../core/password.ts";
import { logSecurity, maskEmailForLog } from "../services/security-log.ts";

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
  /** Génération des sessions du compte : un changement de mot de passe ou « me déconnecter partout » l'augmente. */
  v?: number;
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
    return { ok: false, message: "L'envoi d'e-mails n'est pas encore branché. Connecte-toi avec ton mot de passe ou avec Google." };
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

function ownerEmail(): string {
  return (envOptional("OWNER_EMAIL") ?? "").trim().toLowerCase();
}

/**
 * Crée le compte à la première connexion vérifiée (Google ou lien par e-mail). L'adresse de OWNER_EMAIL devient le
 * propriétaire de la plateforme. Si le compte avait été créé avec un mot de passe sans prouver l'adresse, ce mot de
 * passe est effacé : on ne sait pas qui l'a choisi.
 */
async function ensureProfile(email: string): Promise<SessionUser> {
  const isOwner = ownerEmail() !== "" && ownerEmail() === email;
  const row = await one<{ id: string; email: string }>`
    insert into profiles (email, is_platform_owner, payment_mode, email_verified)
    values (${email}, ${isOwner}, ${isOwner ? "platform" : "subaccount"}, true)
    on conflict (email) do update set email = excluded.email
    returning id, email`;
  await q`update profiles set email_verified = true, password_hash = null where id = ${row!.id} and not email_verified`;
  if (isOwner) await q`update profiles set is_platform_owner = true, payment_mode = 'platform' where id = ${row!.id}`;
  return { id: row!.id, email: row!.email };
}

const BAD_LOGIN = "Adresse e-mail ou mot de passe incorrect.";

/** Inscription avec un mot de passe. L'adresse n'est pas encore vérifiée (voir ensureProfile). */
export async function signUpWithPassword(rawEmail: string, password: string): Promise<{ ok: true } | { ok: false; message: string }> {
  const email = rawEmail.trim().toLowerCase();
  if (!isEmail(email)) return { ok: false, message: "Cette adresse e-mail ne semble pas valide." };
  const problem = passwordProblem(password);
  if (problem) return { ok: false, message: problem };
  if (email === ownerEmail()) return { ok: false, message: "Pour ce compte, utilise « Continuer avec Google »." };
  const existing = await one<{ id: string }>`select id from profiles where email = ${email}`;
  if (existing) return { ok: false, message: "Un compte existe déjà avec cette adresse. Connecte-toi, ou utilise « Mot de passe oublié »." };
  const hash = await hashPassword(password);
  const row = await one<{ id: string; email: string }>`
    insert into profiles (email, payment_mode, password_hash, email_verified)
    values (${email}, 'subaccount', ${hash}, false)
    on conflict (email) do nothing
    returning id, email`;
  if (!row) return { ok: false, message: "Un compte existe déjà avec cette adresse. Connecte-toi." };
  await startSession({ id: row.id, email: row.email });
  return { ok: true };
}

/** Connexion avec un mot de passe. Même message d'erreur que l'adresse existe ou non. */
export async function loginWithPassword(rawEmail: string, password: string): Promise<{ ok: true } | { ok: false; message: string }> {
  const email = rawEmail.trim().toLowerCase();
  if (!isEmail(email) || !password) return { ok: false, message: BAD_LOGIN };
  const row = await one<{ id: string; email: string; password_hash: string | null }>`
    select id, email, password_hash from profiles where email = ${email}`;
  // Calcul fait même sans compte, pour ne pas révéler par le temps de réponse si l'adresse existe.
  const ok = await verifyPassword(password, row?.password_hash ?? "pbkdf2$210000$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA");
  if (!row || !row.password_hash || !ok) {
    await logSecurity("connexion_echec", { email: maskEmailForLog(email) }).catch(() => {});
    if (row && !row.password_hash) return { ok: false, message: "Ce compte n'a pas de mot de passe : connecte-toi avec Google ou demande un lien par e-mail." };
    return { ok: false, message: BAD_LOGIN };
  }
  await startSession({ id: row.id, email: row.email });
  return { ok: true };
}

/** Choisir ou changer son mot de passe une fois connecté. */
export async function setPassword(userId: string, password: string): Promise<string | null> {
  const problem = passwordProblem(password);
  if (problem) return problem;
  // Nouveau mot de passe : les autres appareils sont déconnectés (celui-ci reçoit une nouvelle session).
  await q`update profiles set password_hash = ${await hashPassword(password)}, session_epoch = session_epoch + 1 where id = ${userId}`;
  const me = await one<{ id: string; email: string }>`select id, email from profiles where id = ${userId}`;
  if (me) await startSession(me);
  return null;
}

export async function startSession(user: SessionUser): Promise<void> {
  const exp = Math.floor(Date.now() / 1000) + SESSION_DAYS * 86_400;
  const row = await one<{ session_epoch: number }>`select session_epoch from profiles where id = ${user.id}`;
  const token = await signToken({ exp, u: user.id, e: user.email, v: row?.session_epoch ?? 0 } satisfies SessionClaims, sessionSecret());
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
  // La session doit être de la génération en cours du compte (révocation côté serveur), et le compte exister.
  const epoch = await sessionEpoch(claims.u);
  if (epoch === null || epoch !== (typeof claims.v === "number" ? claims.v : 0)) return null;
  return { id: claims.u, email: claims.e };
}

const sessionEpoch = cache(async (userId: string): Promise<number | null> => {
  if (!/^[0-9a-f-]{36}$/i.test(userId)) return null;
  const row = await one<{ session_epoch: number }>`select session_epoch from profiles where id = ${userId}`;
  return row ? row.session_epoch : null;
});

/** Coupe toutes les sessions ouvertes du compte, sur tous les appareils. */
export async function revokeAllSessions(userId: string): Promise<void> {
  await q`update profiles set session_epoch = session_epoch + 1 where id = ${userId}`;
}
