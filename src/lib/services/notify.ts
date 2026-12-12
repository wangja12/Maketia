import "server-only";
import { adminClient } from "../supabase/admin.ts";
import { sendMail } from "./email.ts";
import { sendTelegram } from "./telegram.ts";

/** Prévient le créateur par Telegram (s'il l'a relié) et par e-mail, et garde une trace. */
export async function notifyCreator(creatorId: string, kind: string, subject: string, text: string): Promise<void> {
  const db = adminClient();
  const { data: profile } = await db.from("profiles").select("email, telegram_chat_id").eq("id", creatorId).single();
  if (!profile) return;
  await db.from("alerts_log").insert({ creator_id: creatorId, kind, message: text });
  const jobs: Promise<unknown>[] = [sendMail({ to: profile.email, subject, text })];
  if (profile.telegram_chat_id) jobs.push(sendTelegram(profile.telegram_chat_id, text));
  const results = await Promise.allSettled(jobs);
  for (const r of results) if (r.status === "rejected") console.error("[notify]", r.reason);
}
