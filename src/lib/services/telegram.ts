import "server-only";
import { envOptional } from "../env.ts";

export async function sendTelegram(chatId: string, text: string): Promise<void> {
  const token = envOptional("TELEGRAM_BOT_TOKEN");
  if (!token) return;
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true }),
  });
  if (!res.ok) console.error(`[telegram] ${res.status} ${await res.text()}`);
}
