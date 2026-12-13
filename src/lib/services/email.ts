import "server-only";
import { env, envOptional } from "../env.ts";

export interface Mail {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

function escape(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Transforme un texte simple en HTML lisible : paragraphes et liens cliquables. */
export function textToHtml(text: string): string {
  return text
    .split(/\n{2,}/)
    .map((p) => `<p>${escape(p).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1">$1</a>').replace(/\n/g, "<br>")}</p>`)
    .join("");
}

type Transport = { sendMail: (o: Record<string, unknown>) => Promise<unknown> };
let smtp: Promise<Transport> | null = null;

/** Notre propre serveur de mail (SMTP) : SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD. */
async function smtpTransport(): Promise<Transport> {
  if (!smtp) {
    smtp = import("nodemailer").then(({ default: nodemailer }) => {
      const port = Number(envOptional("SMTP_PORT") || 587);
      return nodemailer.createTransport({
        host: env("SMTP_HOST"),
        port,
        secure: port === 465,
        requireTLS: port !== 465 && envOptional("SMTP_TLS") !== "false",
        auth: envOptional("SMTP_USER") ? { user: env("SMTP_USER"), pass: env("SMTP_PASSWORD") } : undefined,
      }) as unknown as Transport;
    });
  }
  return smtp;
}

/** Vrai si un moyen d'envoyer des e-mails est configuré (serveur SMTP ou Resend). */
export function mailConfigured(): boolean {
  return !!(envOptional("SMTP_HOST") || envOptional("RESEND_API_KEY"));
}

export async function sendMail(m: Mail): Promise<void> {
  const html = m.html ?? textToHtml(m.text);
  if (envOptional("SMTP_HOST")) {
    const t = await smtpTransport();
    await t.sendMail({ from: env("EMAIL_FROM"), to: m.to, subject: m.subject, text: m.text, html });
    return;
  }
  const key = envOptional("RESEND_API_KEY");
  if (!key) {
    console.warn(`[email] Aucun envoi configuré (SMTP_HOST ou RESEND_API_KEY), e-mail non envoyé : ${m.subject} -> ${m.to}`);
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env("EMAIL_FROM"), to: [m.to], subject: m.subject, text: m.text, html }),
  });
  if (!res.ok) throw new Error(`Resend : ${res.status} ${await res.text()}`);
}
