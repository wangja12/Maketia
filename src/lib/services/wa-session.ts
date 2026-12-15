import "server-only";
// Suivi de l'état du numéro relié par un créateur. Toujours appelé avec l'identifiant du créateur lu côté serveur
// (session de connexion, ou propriétaire de la session OpenWA en base), jamais avec une valeur venue du navigateur.
import { one, q } from "../db/index.ts";
import { maskPhone, sessionTransition } from "../core/wa-followup.ts";
import { waPhone } from "../core/whatsapp.ts";
import { getSession, logoutSession, type WaSession } from "./openwa.ts";
import { notifyCreator } from "./notify.ts";

export async function syncCreatorSession(creatorId: string, known?: WaSession | null): Promise<string | null> {
  const p = await one<{ wa_session_id: string | null; wa_status: string | null }>`
    select wa_session_id, wa_status from profiles where id = ${creatorId}`;
  if (!p?.wa_session_id) return null;
  const live = known && known.id === p.wa_session_id ? known : await getSession(p.wa_session_id);
  if (!live) return p.wa_status;
  const phone = waPhone(live.phone);
  const other = phone
    ? await one<{ id: string }>`select id from profiles where wa_phone = ${phone} and id <> ${creatorId} and wa_status = 'ready'`
    : null;
  const t = sessionTransition({ status: p.wa_status }, { status: live.status, phone }, !!other);
  if (t.logout) await logoutSession(p.wa_session_id);
  try {
    await q`update profiles set wa_status = ${t.status}, wa_phone = ${t.status === "ready" ? phone : null},
              wa_connected_at = case when ${t.status} = 'ready' and wa_connected_at is null then now() else wa_connected_at end
            where id = ${creatorId} and wa_session_id = ${p.wa_session_id}`;
  } catch {
    // Deux comptes au même instant avec le même numéro : l'index unique refuse le second.
    console.error("[whatsapp] numéro déjà relié ailleurs", maskPhone(phone));
    await logoutSession(p.wa_session_id);
    await q`update profiles set wa_status = 'duplicate', wa_phone = null where id = ${creatorId}`;
    t.alert = "duplicate";
    t.status = "duplicate";
  }
  if (t.alert === "disconnected") {
    await notifyCreator(creatorId, "whatsapp", "Ton WhatsApp est déconnecté de Maketia",
      "Ton numéro WhatsApp n'est plus relié à Maketia : les relances WhatsApp sont en pause, les e-mails continuent. Reconnecte-le dans Réglages (code QR).").catch(() => {});
  }
  if (t.alert === "duplicate") {
    await notifyCreator(creatorId, "whatsapp", "Ce numéro WhatsApp est déjà relié à un autre compte",
      "Le numéro que tu as scanné est déjà relié à un autre compte Maketia. Pour éviter toute confusion, il n'a pas été relié au tien. Utilise un autre numéro, ou délie-le d'abord de l'autre compte.").catch(() => {});
  }
  return t.status;
}
