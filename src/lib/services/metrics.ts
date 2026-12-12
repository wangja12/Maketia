import "server-only";
import { adminClient } from "../supabase/admin.ts";
import { funnel, funnelByVariant, type FunnelStats, type OrderLite, type TrackEvent } from "../core/analytics.ts";

export interface ProductMetrics {
  overall: FunnelStats;
  byVariant: Map<string, FunnelStats>;
  events: TrackEvent[];
  orders: OrderLite[];
}

/** Indicateurs d'un produit sur une fenêtre glissante (30 jours par défaut). */
export async function productMetrics(productId: string, days = 30): Promise<ProductMetrics> {
  const db = adminClient();
  const since = new Date(Date.now() - days * 86_400_000).toISOString();
  const [{ data: ev }, { data: ord }] = await Promise.all([
    db.from("events").select("variant_id, visitor_id, type, value, source").eq("product_id", productId).gte("created_at", since).limit(100_000),
    db.from("orders").select("variant_id, status, amount_xof, bump_included, source").eq("product_id", productId).gte("created_at", since).limit(50_000),
  ]);
  const events: TrackEvent[] = (ev ?? []).map((e) => ({
    variantId: e.variant_id,
    visitorId: e.visitor_id,
    type: e.type,
    value: e.value,
    source: e.source,
  }));
  const orders: OrderLite[] = (ord ?? []).map((o) => ({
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
  const db = adminClient();
  const [{ data: grants }, { data: modules }, { data: lessons }] = await Promise.all([
    db.from("access_grants").select("id, created_at").eq("product_id", productId).eq("revoked", false),
    db.from("course_modules").select("id, position").eq("product_id", productId).order("position"),
    db.from("lessons").select("id, module_id").eq("product_id", productId),
  ]);
  const students = grants?.length ?? 0;
  if (!students || !modules?.length || !lessons?.length) return { students, fastCompletion: [] };
  const { data: progress } = await db
    .from("lesson_progress")
    .select("grant_id, lesson_id, completed_at")
    .in("grant_id", grants!.map((g) => g.id))
    .not("completed_at", "is", null);
  const grantStart = new Map<string, number>(grants!.map((g): [string, number] => [g.id, new Date(g.created_at).getTime()]));
  const fastCompletion = modules.map((m, moduleIndex) => {
    const ids = lessons.filter((l) => l.module_id === m.id).map((l) => l.id);
    let fast = 0;
    for (const g of grants!) {
      const done = (progress ?? []).filter((p) => p.grant_id === g.id && ids.includes(p.lesson_id));
      if (ids.length === 0 || done.length < ids.length) continue;
      const last = Math.max(...done.map((p) => new Date(p.completed_at!).getTime()));
      if (last - grantStart.get(g.id)! <= 86_400_000) fast++;
    }
    return { moduleIndex, share: fast / students };
  });
  return { students, fastCompletion };
}
