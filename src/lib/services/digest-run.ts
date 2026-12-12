import "server-only";
import { q } from "../db/index.ts";
import { dailyDigest } from "../core/alerts.ts";
import { notifyCreator } from "./notify.ts";
import { productMetrics } from "./metrics.ts";

/** Résumé du jour envoyé à chaque créateur qui a vendu aujourd'hui. */
export async function runDigest(now = new Date()): Promise<{ sent: number }> {
  const start = new Date(now);
  start.setUTCHours(0, 0, 0, 0);
  const orders = await q<{ product_id: string; creator_id: string; amount_xof: number; title: string }>`
    select o.product_id, o.creator_id, o.amount_xof, p.title
    from orders o join products p on p.id = o.product_id
    where o.status = 'paid' and o.paid_at >= ${start.toISOString()}`;
  const byProduct = new Map<string, { creatorId: string; title: string; count: number; revenue: number }>();
  for (const o of orders) {
    const cur = byProduct.get(o.product_id) ?? { creatorId: o.creator_id, title: o.title, count: 0, revenue: 0 };
    cur.count++;
    cur.revenue += o.amount_xof;
    byProduct.set(o.product_id, cur);
  }
  let sent = 0;
  for (const [productId, s] of byProduct) {
    const [metrics, variants] = await Promise.all([
      productMetrics(productId, 7),
      q<{ id: string; label: string; status: string }>`
        select id, label, status from page_variants where product_id = ${productId} and status in ('active', 'winner')`,
    ]);
    let best: { label: string; conversionRate: number } | null = null;
    if (variants.length > 1) {
      for (const v of variants) {
        const f = metrics.byVariant.get(v.id);
        if (f && f.visitors >= 50 && (!best || f.conversionRate > best.conversionRate)) best = { label: v.label, conversionRate: f.conversionRate };
      }
    }
    const text = dailyDigest({ productTitle: s.title, todayPaid: s.count, todayRevenue: s.revenue, bestVariant: best });
    await notifyCreator(s.creatorId, "digest", `Tes ventes du jour : ${s.title}`, text);
    sent++;
  }
  return { sent };
}
