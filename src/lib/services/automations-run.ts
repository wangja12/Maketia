import "server-only";
import { q, toDate } from "../db/index.ts";
import { siteUrl } from "../env.ts";
import { fillTags, isDue, type Trigger } from "../core/selling.ts";
import { sendMail } from "./email.ts";

/**
 * Messages automatiques des créateurs (après un achat, un paiement commencé mais pas fini, un paiement refusé).
 * Chaque message part une seule fois par commande : l'envoi est noté avant d'écrire, comme pour les relances.
 */
export async function runAutomations(now = new Date()): Promise<{ sent: number }> {
  const since = new Date(now.getTime() - 15 * 86_400_000).toISOString();
  const rows = await q<{
    automation_id: string;
    trigger: Trigger;
    delay_hours: number;
    subject: string;
    body: string;
    order_id: string;
    reference: string;
    buyer_email: string;
    buyer_name: string | null;
    event_at: unknown;
    title: string;
    slug: string;
  }>`
    select a.id as automation_id, a.trigger, a.delay_hours, a.subject, a.body,
           o.id as order_id, o.reference, o.buyer_email, o.buyer_name,
           case when a.trigger = 'paid' then o.paid_at else o.created_at end as event_at,
           p.title, p.slug
    from automations a
    join products p on p.id = a.product_id
    join orders o on o.product_id = a.product_id and o.kind = 'main'
    where a.active
      and o.created_at >= greatest(a.created_at, ${since}::timestamptz)
      and (
        (a.trigger = 'paid' and o.status = 'paid')
        or (a.trigger = 'failed' and o.status = 'failed')
        or (a.trigger = 'abandoned' and o.status in ('pending', 'abandoned'))
      )
      and not exists (select 1 from automation_sends s where s.automation_id = a.id and s.order_id = o.id)
    limit 2000`;
  let sent = 0;
  for (const r of rows) {
    if (!r.event_at || !isDue(toDate(r.event_at), r.delay_hours, now)) continue;
    // Paiement pas terminé : rien si la personne a fini par acheter ce produit entre-temps.
    if (r.trigger !== "paid") {
      const bought = await q`
        select 1 from orders where product_id = (select product_id from orders where id = ${r.order_id})
          and lower(buyer_email) = lower(${r.buyer_email}) and status = 'paid' limit 1`;
      if (bought.length) {
        await q`insert into automation_sends (automation_id, order_id) values (${r.automation_id}, ${r.order_id}) on conflict do nothing`;
        continue;
      }
    }
    const marked = await q`
      insert into automation_sends (automation_id, order_id) values (${r.automation_id}, ${r.order_id})
      on conflict do nothing returning order_id`;
    if (!marked.length) continue;
    const link = r.trigger === "paid" ? `${siteUrl()}/merci/${r.reference}` : `${siteUrl()}/p/${r.slug}?src=message-auto`;
    const vars = { name: r.buyer_name, product: r.title, email: r.buyer_email, link };
    let text = fillTags(r.body, vars);
    if (!/\{lien\}/i.test(r.body)) text += `\n\n${r.trigger === "paid" ? "Ton accès" : "Le lien"} : ${link}`;
    try {
      await sendMail({ to: r.buyer_email, subject: fillTags(r.subject, vars).slice(0, 150), text });
      sent++;
    } catch (e) {
      console.error("[automatisations]", r.automation_id, e);
    }
  }
  return { sent };
}
