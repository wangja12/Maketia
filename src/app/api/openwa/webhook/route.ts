// Événements de la passerelle OpenWA, signés (X-OpenWA-Signature) avec un secret propre à chaque session :
// - un acheteur répond STOP : il ne reçoit plus de message de ce créateur ;
// - l'état du numéro change (relié, déconnecté).
import { one, q } from "@/lib/db/index.ts";
import { isStop, senderPhone, STOP_CONFIRM, verifyOpenWaSignature } from "@/lib/core/wa-followup.ts";
import { openWaWebhookSecret, sendFromSession } from "@/lib/services/openwa.ts";
import { syncCreatorSession } from "@/lib/services/wa-session.ts";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const raw = await req.text();
  if (raw.length > 200_000) return new Response("Trop gros.", { status: 413 });
  let evt: { event?: string; sessionId?: string; data?: Record<string, unknown> };
  try {
    evt = JSON.parse(raw);
  } catch {
    return new Response("Requête invalide.", { status: 400 });
  }
  const sessionId = typeof evt.sessionId === "string" ? evt.sessionId.slice(0, 128) : "";
  if (!sessionId) return new Response("Session manquante.", { status: 400 });
  if (!(await verifyOpenWaSignature(raw, req.headers.get("x-openwa-signature"), await openWaWebhookSecret(sessionId)))) {
    return new Response("Signature invalide.", { status: 401 });
  }
  const creator = await one<{ id: string }>`select id from profiles where wa_session_id = ${sessionId}`;
  if (!creator) return new Response("ok");
  const data = evt.data ?? {};

  if (evt.event === "message.received" && data.fromMe !== true && data.isGroup !== true && isStop(data.body)) {
    const phone = senderPhone(data.from, data.senderPhone);
    if (phone) {
      const added = await q`insert into wa_optouts (creator_id, phone) values (${creator.id}, ${phone}) on conflict do nothing returning phone`;
      await q`update wa_queue set status = 'skipped', note = 'stop' where creator_id = ${creator.id} and phone = ${phone} and status = 'queued'`;
      if (added.length) await sendFromSession(sessionId, phone, STOP_CONFIRM).catch(() => {});
    }
  }

  if (evt.event === "session.status" || evt.event === "session.authenticated" || evt.event === "session.disconnected") {
    // L'état est relu chez OpenWA (source sûre), pour ce créateur seulement.
    await syncCreatorSession(creator.id).catch((e) => console.error("[whatsapp] état", e));
  }
  return new Response("ok");
}
