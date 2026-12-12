import "server-only";
import { q, toDate } from "../db/index.ts";
import { funnel, funnelByVariant, type FunnelStats, type OrderLite, type TrackEvent } from "../core/analytics.ts";

export interface ProductMetrics {
  overall: FunnelStats;
  byVariant: Map<string, FunnelStats>;
  events: TrackEvent[];
  orders: OrderLite[];
}

/** Indicateurs d'un produit sur une fenêtre glissante (30 jours par défaut). */
export async function productMetrics(productId: string, days = 30): Promise<ProductMetrics> {
  const since = new Date(Date.now() - days * 86_400_000).toISOString();
  const [ev, ord] = await Promise.all([
    q<{ variant_id: string | null; visitor_id: string; type: TrackEvent["type"]; value: number | null; source: string | null }>`
      select variant_id, visitor_id, type, value, source from events
      where product_id = ${productId} and created_at >= ${since} limit 100000`,
    q<{ variant_id: string | null; status: OrderLite["status"]; amount_xof: number; bump_included: boolean; source: string | null }>`
      select variant_id, status, amount_xof, bump_included, source from orders
      where product_id = ${productId} and created_at >= ${since} limit 50000`,
  ]);
  const events: TrackEvent[] = ev.map((e) => ({
    variantId: e.variant_id,
    visitorId: e.visitor_id,
    type: e.type,
    value: e.value,
    source: e.source,
  }));
  const orders: OrderLite[] = ord.map((o) => ({
    variantId: o.variant_id,
    status: o.status,
    amount: o.amount_xof,
    bumpIncluded: o.bump_included,
    source: o.source,
  }));
  return { overall: funnel(events, orders), byVariant: funnelByVariant(events, orders), events, orders };
}

/** Pour chaque module : part des élèves qui l'ont terminé en moins de 24 h après leur achat. */
export async function courseFastCompletion(productId: string): Promise<{ students: number; fastCompletion: { moduleIndex: number; share: number }[] }> {
  const [grants, modules, lessons] = await Promise.all([
    q<{ id: string; created_at: unknown }>`select id, created_at from access_grants where product_id = ${productId} and not revoked`,
    q<{ id: string; position: number }>`select id, position from course_modules where product_id = ${productId} order by position`,
    q<{ id: string; module_id: string }>`select id, module_id from lessons where product_id = ${productId}`,
  ]);
  const students = grants.length;
  if (!students || !modules.length || !lessons.length) return { students, fastCompletion: [] };
  const progress = await q<{ grant_id: string; lesson_id: string; completed_at: unknown }>`
    select lp.grant_id, lp.lesson_id, lp.completed_at from lesson_progress lp
    join access_grants g on g.id = lp.grant_id
    where g.product_id = ${productId} and lp.completed_at is not null`;
  const grantStart = new Map<string, number>(grants.map((g): [string, number] => [g.id, toDate(g.created_at).getTime()]));
  const fastCompletion = modules.map((m, moduleIndex) => {
    const ids = lessons.filter((l) => l.module_id === m.id).map((l) => l.id);
    let fast = 0;
    for (const g of grants) {
      const done = progress.filter((p) => p.grant_id === g.id && ids.includes(p.lesson_id));
      if (ids.length === 0 || done.length < ids.length) continue;
      const last = Math.max(...done.map((p) => toDate(p.completed_at).getTime()));
      if (last - grantStart.get(g.id)! <= 86_400_000) fast++;
    }
    return { moduleIndex, share: fast / students };
  });
  return { students, fastCompletion };
}
