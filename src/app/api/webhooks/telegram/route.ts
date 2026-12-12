import { one, q } from "@/lib/db/index.ts";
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

  const link = text.match(/^\/start\s+([A-Z0-9]{8})$/i) ?? text.match(/^LIER\s+([A-Z0-9]{8})$/i);
  if (link) {
    const linked = await q`
      update profiles set telegram_chat_id = ${chat}, telegram_link_code = null
      where telegram_link_code = ${link[1].toUpperCase()} returning id`;
    await sendTelegram(chat, linked.length ? "C'est relié : tu recevras ici tes ventes et les décisions à prendre." : "Code inconnu ou déjà utilisé. Copie le code affiché dans tes réglages Maketia.");
    return json({ ok: true });
  }

  const reply = parseReply(text);
  if (!reply) {
    await sendTelegram(chat, "Pour répondre à une proposition, écris par exemple « OUI 4F2A9C » ou « NON 4F2A9C ».");
    return json({ ok: true });
  }
  const creator = await one<{ id: string }>`select id from profiles where telegram_chat_id = ${chat}`;
  if (!creator) {
    await sendTelegram(chat, "Cette conversation n'est reliée à aucun compte Maketia.");
    return json({ ok: true });
  }
  const pending = await q<{ id: string }>`select id from proposals where creator_id = ${creator.id} and status = 'pending'`;
  const match = pending.find((p) => proposalCode(p.id) === reply.code);
  if (!match) {
    await sendTelegram(chat, "Je ne trouve pas de proposition en attente avec ce code.");
    return json({ ok: true });
  }
  const message = await decideProposal(match.id, creator.id, reply.decision);
  await sendTelegram(chat, message);
  return json({ ok: true });
}
