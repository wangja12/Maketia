import { adminClient } from "@/lib/supabase/admin.ts";
import { parseReply, proposalCode } from "@/lib/core/alerts.ts";
import { safeEqual } from "@/lib/core/encoding.ts";
import { sendTelegram } from "@/lib/services/telegram.ts";
import { decideProposal } from "@/lib/services/proposals.ts";
import { fail, json } from "@/lib/http.ts";

/**
 * Bot Telegram : relie un compte créateur à une conversation, puis reçoit ses réponses OUI / NON.
 * Seule la conversation reliée au créateur peut répondre à ses propositions.
 */
export async function POST(req: Request) {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!secret || !safeEqual(req.headers.get("x-telegram-bot-api-secret-token") ?? "", secret)) {
    return fail("Non autorisé.", 401);
  }
  const update = (await req.json().catch(() => null)) as { message?: { chat?: { id?: number }; text?: string } } | null;
  const chatId = update?.message?.chat?.id;
  const text = update?.message?.text?.trim() ?? "";
  if (!chatId || !text) return json({ ok: true });
  const chat = String(chatId);
  const db = adminClient();

  const link = text.match(/^\/start\s+([A-Z0-9]{8})$/i) ?? text.match(/^LIER\s+([A-Z0-9]{8})$/i);
  if (link) {
    const { data } = await db
      .from("profiles")
      .update({ telegram_chat_id: chat, telegram_link_code: null })
      .eq("telegram_link_code", link[1].toUpperCase())
      .select("id");
    await sendTelegram(chat, data?.length ? "C'est relié : tu recevras ici tes ventes et les décisions à prendre." : "Code inconnu ou déjà utilisé. Copie le code affiché dans tes réglages Maketia.");
    return json({ ok: true });
  }

  const reply = parseReply(text);
  if (!reply) {
    await sendTelegram(chat, "Pour répondre à une proposition, écris par exemple « OUI 4F2A9C » ou « NON 4F2A9C ».");
    return json({ ok: true });
  }
  const { data: creator } = await db.from("profiles").select("id").eq("telegram_chat_id", chat).single();
  if (!creator) {
    await sendTelegram(chat, "Cette conversation n'est reliée à aucun compte Maketia.");
    return json({ ok: true });
  }
  const { data: pending } = await db.from("proposals").select("id").eq("creator_id", creator.id).eq("status", "pending");
  const match = (pending ?? []).find((p) => proposalCode(p.id) === reply.code);
  if (!match) {
    await sendTelegram(chat, "Je ne trouve pas de proposition en attente avec ce code.");
    return json({ ok: true });
  }
  const message = await decideProposal(match.id, creator.id, reply.decision);
  await sendTelegram(chat, message);
  return json({ ok: true });
}
