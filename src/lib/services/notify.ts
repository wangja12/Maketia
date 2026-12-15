import "server-only";
import { one, q } from "../db/index.ts";
import { sendMail } from "./email.ts";
import { sendTelegram } from "./telegram.ts";
import { sendWhatsAppAlert, whatsappApiReady } from "./whatsapp-api.ts";

// Seules les alertes utiles partent sur WhatsApp, car chaque message est payant.
const WHATSAPP_KINDS = new Set(["sale", "payout", "proposal"]);

/** Prévient le créateur par Telegram (s'il l'a relié) et par e-mail, et garde une trace. */
export async function notifyCreator(creatorId: string, kind: string, subject: string, text: string): Promise<void> {
  const profile = await one<{ email: string; telegram_chat_id: string | null; whatsapp: string | null; whatsapp_alerts: boolean }>`
    select email, telegram_chat_id, whatsapp, whatsapp_alerts from profiles where id = ${creatorId}`;
  if (!profile) return;
  await q`insert into alerts_log (creator_id, kind, message) values (${creatorId}, ${kind}, ${text})`;
  const jobs: Promise<unknown>[] = [sendMail({ to: profile.email, subject, text })];
  if (profile.telegram_chat_id) jobs.push(sendTelegram(profile.telegram_chat_id, text));
  if (profile.whatsapp_alerts && profile.whatsapp && WHATSAPP_KINDS.has(kind) && whatsappApiReady()) jobs.push(sendWhatsAppAlert(profile.whatsapp, text));
  const results = await Promise.allSettled(jobs);
  for (const r of results) if (r.status === "rejected") console.error("[notify]", r.reason);
}
