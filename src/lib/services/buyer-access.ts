import "server-only";
// Connexion à l'espace acheteur par code à usage unique (voir core/buyer-access.ts).

import { one, q } from "../db/index.ts";
import { env } from "../env.ts";
import { CODE_MAX_ATTEMPTS, CODE_MINUTES, maskEmail, newCode, parseIdentifier } from "../core/buyer-access.ts";
import { signToken, verifyToken, type TokenPayload } from "../core/tokens.ts";
import { loginWithVerifiedEmail } from "../auth/index.ts";
import { mailConfigured, sendMail } from "./email.ts";
import { overLimit } from "./ratelimit.ts";

interface Ticket extends TokenPayload {
  c: string; // identifiant du code
}

async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

export type CodeRequest = { ok: true; masked: string; ticket: string } | { ok: false; error: string };

export async function requestBuyerCode(raw: string, ip: string): Promise<CodeRequest> {
  const id = parseIdentifier(raw);
  if (!id) return { ok: false, error: "Entre l'e-mail ou le numéro de téléphone utilisé lors de ton achat." };
  if (await overLimit("acheteur-ip", ip, 20, 60)) return { ok: false, error: "Trop de demandes. Réessaie dans une heure." };

  // L'adresse e-mail de l'achat : celle saisie, ou celle du dernier achat payé avec ce numéro.
  const row =
    id.kind === "email"
      ? await one<{ email: string }>`
          select lower(buyer_email) as email from orders where lower(buyer_email) = ${id.email} and status = 'paid' limit 1`
      : await one<{ email: string }>`
          select lower(buyer_email) as email from orders
          where status = 'paid' and buyer_phone is not null
            and right(regexp_replace(buyer_phone, ${"[^0-9]"}, '', 'g'), ${id.digits.length}::int) = ${id.digits}
          order by paid_at desc nulls last limit 1`;
  if (!mailConfigured()) return { ok: false, error: "L'envoi des codes par e-mail n'est pas encore ouvert sur Maketia. Réessaie bientôt." };
  // Même réponse qu'un achat existe ou non : personne ne peut savoir qui a acheté quoi en essayant des adresses
  // ou des numéros. On ne montre que ce que la personne a tapé elle-même, jamais l'e-mail lié à un numéro.
  const shown = id.kind === "email" ? maskEmail(id.email) : "l'adresse e-mail de cet achat";
  if (!row) {
    const ticket = await signToken({ exp: Math.floor(Date.now() / 1000) + CODE_MINUTES * 60, c: crypto.randomUUID() } satisfies Ticket, env("SESSION_SECRET"));
    return { ok: true, masked: shown, ticket };
  }
  if (await overLimit("acheteur-email", row.email, 5, 60)) return { ok: false, error: "Trop de codes demandés pour cet achat. Réessaie dans une heure." };

  const code = newCode();
  const created = await one<{ id: string }>`
    insert into buyer_codes (email, code_hash, expires_at)
    values (${row.email}, 'x', now() + make_interval(mins => ${CODE_MINUTES}::int)) returning id`;
  await q`update buyer_codes set code_hash = ${await sha256(`${created!.id}:${code}`)} where id = ${created!.id}`;
  if (Math.random() < 0.05) await q`delete from buyer_codes where expires_at < now() - interval '1 day'`;
  await sendMail({
    to: row.email,
    subject: `${code} : ton code pour retrouver tes achats`,
    text: `Bonjour,\n\nVoici ton code pour ouvrir ton espace acheteur Maketia : ${code}\n\nIl est valable ${CODE_MINUTES} minutes. Si tu n'as rien demandé, ignore cet e-mail.`,
  });
  const ticket = await signToken({ exp: Math.floor(Date.now() / 1000) + CODE_MINUTES * 60, c: created!.id } satisfies Ticket, env("SESSION_SECRET"));
  return { ok: true, masked: shown, ticket };
}

/** Vérifie le code ; s'il est bon, ouvre la session de l'acheteur. */
export async function verifyBuyerCode(ticket: string, rawCode: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const t = await verifyToken<Ticket>(ticket, env("SESSION_SECRET"));
  if (!t || typeof t.c !== "string") return { ok: false, error: "Ce code a expiré. Demandes-en un nouveau." };
  const code = rawCode.replace(/\D/g, "");
  if (code.length !== 6) return { ok: false, error: "Le code a 6 chiffres." };
  const row = await one<{ email: string; code_hash: string }>`
    update buyer_codes set attempts = attempts + 1
    where id = ${t.c} and used_at is null and expires_at > now() and attempts < ${CODE_MAX_ATTEMPTS}
    returning email, code_hash`;
  if (!row) return { ok: false, error: "Ce code a expiré ou a été trop essayé. Demandes-en un nouveau." };
  if (row.code_hash !== (await sha256(`${t.c}:${code}`))) return { ok: false, error: "Code incorrect." };
  await q`update buyer_codes set used_at = now() where id = ${t.c}`;
  await loginWithVerifiedEmail(row.email);
  return { ok: true };
}
