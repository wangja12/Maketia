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

export async function sendMail(m: Mail): Promise<void> {
  const key = envOptional("RESEND_API_KEY");
  if (!key) {
    console.warn(`[email] RESEND_API_KEY absent, e-mail non envoyé : ${m.subject} -> ${m.to}`);
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env("EMAIL_FROM"), to: [m.to], subject: m.subject, text: m.text, html: m.html ?? textToHtml(m.text) }),
  });
  if (!res.ok) throw new Error(`Resend : ${res.status} ${await res.text()}`);
}
