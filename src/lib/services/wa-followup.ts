import "server-only";
// File des relances WhatsApp aux acheteurs. On met un message en file (paiement non terminé ou échoué, merci après
// achat) si l'acheteur a donné son numéro au paiement (la page le prévient) et si le créateur a relié son numéro et
// activé les relances. L'envoi (tâche planifiée) vérifie STOP et les plafonds juste avant chaque message.
import { one, q, toDate } from "../db/index.ts";
import { envOptional, siteUrl } from "../env.ts";
import { waPhone } from "../core/whatsapp.ts";
import { DEFAULT_DAILY_CAP, dailyCap, followUpText, maskPhone, mayFollowUp, senderFor, spacingMs, type WaKind } from "../core/wa-followup.ts";
import { syncCreatorSession } from "./wa-session.ts";
import { openWaConfigured, sendFromSession } from "./openwa.ts";

export async function queueFollowUp(orderId: string, kind: WaKind): Promise<boolean> {
  if (!(await openWaConfigured())) return false;
  const o = await one<{
    id: string; creator_id: string; buyer_phone: string | null; buyer_name: string | null; wa_optin: boolean;
    title: string; slug: string; creator_name: string | null; wa_session_id: string | null; wa_followups: boolean; wa_status: string | null;
  }>`
    select o.id, o.creator_id, o.buyer_phone, o.buyer_name, o.wa_optin, p.title, p.slug,
           c.display_name as creator_name, c.wa_session_id, c.wa_followups, c.wa_status
    from orders o join products p on p.id = o.product_id join profiles c on c.id = o.creator_id
    where o.id = ${orderId}`;
  if (!o || !o.wa_followups || !o.wa_session_id) return false;
  const phone = waPhone(o.buyer_phone);
  if (!phone) return false;
  const body = followUpText(kind, {
    buyerName: o.buyer_name,
    creatorName: o.creator_name || "le créateur",
    title: o.title,
    link: `${siteUrl()}/p/${o.slug}?relance=wa`,
  });
  const added = await q`
    insert into wa_queue (creator_id, order_id, phone, kind, body) values (${o.creator_id}, ${o.id}, ${phone}, ${kind}, ${body})
    on conflict (order_id, kind) do nothing returning id`;
  return added.length > 0;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Envoie la file : chaque numéro de créateur à son rythme, en parallèle, sans dépasser budgetMs. */
export async function runFollowUps(budgetMs = 270_000, now = new Date()): Promise<{ sent: number; skipped: number; failed: number }> {
  const stats = { sent: 0, skipped: 0, failed: 0 };
  if (!(await openWaConfigured())) return stats;
  const deadline = Date.now() + budgetMs;
  // Un message en file depuis plus de 3 jours n'a plus de sens.
  await q`update wa_queue set status = 'skipped', note = 'trop ancien' where status = 'queued' and created_at < now() - interval '3 days'`;
  const creators = await q<{ creator_id: string; wa_session_id: string | null; wa_followups: boolean; wa_status: string | null; wa_connected_at: unknown }>`
    select c.id as creator_id, c.wa_session_id, c.wa_followups, c.wa_status, c.wa_connected_at
    from profiles c where c.id in (select distinct creator_id from wa_queue where status = 'queued')`;
  const configured = Number(envOptional("WA_DAILY_CAP") ?? DEFAULT_DAILY_CAP) || DEFAULT_DAILY_CAP;

  await Promise.all(creators.map(async (c) => {
    const creator = { id: c.creator_id, sessionId: c.wa_session_id, status: c.wa_status, followups: c.wa_followups };
    const cap = dailyCap(c.wa_connected_at ? toDate(c.wa_connected_at) : null, now, configured);
    const items = await q<{ id: string; creator_id: string; order_creator_id: string | null; phone: string; body: string; kind: string; bought: boolean }>`
      select w.id, w.creator_id, o.creator_id as order_creator_id, w.phone, w.body, w.kind,
             exists (select 1 from orders x where x.product_id = o.product_id and lower(x.buyer_email) = lower(o.buyer_email) and x.status = 'paid') as bought
      from wa_queue w left join orders o on o.id = w.order_id
      where w.creator_id = ${c.creator_id} and w.status = 'queued' order by w.created_at limit 50`;
    let first = true;
    for (const it of items) {
      const route = senderFor({ id: it.id, creatorId: it.creator_id, orderCreatorId: it.order_creator_id, kind: it.kind, bought: it.bought }, creator);
      if ("wait" in route) break; // numéro pas prêt : tout attend, rien n'est perdu
      if ("skip" in route) {
        await q`update wa_queue set status = 'skipped', note = ${route.skip} where id = ${it.id} and status = 'queued'`;
        stats.skipped++;
        continue;
      }
      const counts = await one<{ buyer: number; today: number; stop: boolean }>`
        select
          (select count(*)::int from wa_queue where creator_id = ${c.creator_id} and phone = ${it.phone} and status = 'sent' and sent_at > now() - interval '30 days') as buyer,
          (select count(*)::int from wa_queue where creator_id = ${c.creator_id} and status = 'sent' and sent_at > now() - interval '24 hours') as today,
          exists (select 1 from wa_optouts where creator_id = ${c.creator_id} and phone = ${it.phone}) as stop`;
      const verdict = mayFollowUp({ optedOut: !!counts?.stop, sentToBuyer30d: counts?.buyer ?? 0, sentTodayByCreator: counts?.today ?? 0, cap });
      if (verdict === "daily_limit") break; // le reste attend demain
      if (verdict !== "ok") {
        await q`update wa_queue set status = 'skipped', note = ${verdict} where id = ${it.id} and status = 'queued'`;
        stats.skipped++;
        continue;
      }
      const pause = first ? 0 : spacingMs();
      if (Date.now() + pause + 25_000 > deadline) break;
      if (pause) await sleep(pause);
      first = false;
      // Marqué avant l'envoi, et seulement si la ligne est encore en file : jamais deux envois du même message,
      // même si deux tâches planifiées tournent en même temps.
      const claimed = await q`update wa_queue set status = 'sent', sent_at = now() where id = ${it.id} and status = 'queued' and creator_id = ${c.creator_id} returning id`;
      if (!claimed.length) continue;
      try {
        await sendFromSession(route.send, it.phone, it.body);
        stats.sent++;
      } catch (e) {
        // Pas de nouvel essai : on ne sait pas si le message est parti, et il ne doit jamais partir deux fois.
        await q`update wa_queue set status = 'failed', note = ${String(e instanceof Error ? e.message : e).slice(0, 120)} where id = ${it.id}`;
        console.error("[whatsapp] envoi en échec", c.creator_id, maskPhone(it.phone));
        stats.failed++;
        await syncCreatorSession(c.creator_id).catch(() => {});
        break; // numéro déconnecté ou passerelle en panne : on arrête pour ce créateur
      }
    }
  }));
  return stats;
}
