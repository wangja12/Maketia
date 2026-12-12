import "server-only";
import { adminClient } from "../supabase/admin.ts";
import { dailyDigest } from "../core/alerts.ts";
import { notifyCreator } from "./notify.ts";
import { productMetrics } from "./metrics.ts";

/** Résumé du jour envoyé à chaque créateur qui a vendu aujourd'hui. */
export async function runDigest(now = new Date()): Promise<{ sent: number }> {
  const db = adminClient();
  const start = new Date(now);
  start.setUTCHours(0, 0, 0, 0);
  const { data: orders } = await db
    .from("orders")
    .select("product_id, creator_id, amount_xof, products(title)")
    .eq("status", "paid")
    .gte("paid_at", start.toISOString());
  const byProduct = new Map<string, { creatorId: string; title: string; count: number; revenue: number }>();
  for (const o of orders ?? []) {
    const product = (Array.isArray(o.products) ? o.products[0] : o.products) as { title: string } | null;
    const cur = byProduct.get(o.product_id) ?? { creatorId: o.creator_id, title: product?.title ?? "", count: 0, revenue: 0 };
    cur.count++;
    cur.revenue += o.amount_xof;
    byProduct.set(o.product_id, cur);
  }
  let sent = 0;
  for (const [productId, s] of byProduct) {
    const [metrics, { data: variants }] = await Promise.all([
      productMetrics(productId, 7),
      db.from("page_variants").select("id, label, status").eq("product_id", productId).in("status", ["active", "winner"]),
    ]);
    let best: { label: string; conversionRate: number } | null = null;
    if ((variants ?? []).length > 1) {
      for (const v of variants ?? []) {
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
