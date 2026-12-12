// Calcul des indicateurs du tunnel à partir des événements et des commandes.

export type EventType = "view" | "scroll" | "cta_click" | "checkout_start";

export interface TrackEvent {
  variantId: string | null;
  visitorId: string;
  type: EventType;
  /** Pour "scroll" : profondeur atteinte en %, 25/50/75/100. */
  value?: number | null;
  source?: string | null;
}

export interface OrderLite {
  variantId: string | null;
  status: "pending" | "paid" | "failed" | "abandoned" | "refunded";
  amount: number;
  bumpIncluded: boolean;
  source?: string | null;
}

export interface FunnelStats {
  visitors: number;
  scroll: Record<25 | 50 | 75 | 100, number>;
  ctaClicks: number;
  checkoutStarts: number;
  paid: number;
  revenue: number;
  conversionRate: number;
  aov: number;
  checkoutAbandonRate: number;
  bumpTakeRate: number;
  /** Part des visiteurs partis avant 25 % de la page. */
  earlyBounceRate: number;
}

const DEPTHS = [25, 50, 75, 100] as const;

export function funnel(events: TrackEvent[], orders: OrderLite[]): FunnelStats {
  const visitors = new Set<string>();
  const ctas = new Set<string>();
  const starts = new Set<string>();
  const maxDepth = new Map<string, number>();
  for (const e of events) {
    if (e.type === "view") visitors.add(e.visitorId);
    if (e.type === "cta_click") ctas.add(e.visitorId);
    if (e.type === "checkout_start") starts.add(e.visitorId);
    if (e.type === "scroll" && typeof e.value === "number") {
      maxDepth.set(e.visitorId, Math.max(maxDepth.get(e.visitorId) ?? 0, e.value));
    }
  }
  const scroll = { 25: 0, 50: 0, 75: 0, 100: 0 } as Record<25 | 50 | 75 | 100, number>;
  for (const d of maxDepth.values()) for (const step of DEPTHS) if (d >= step) scroll[step]++;

  const paidOrders = orders.filter((o) => o.status === "paid");
  const revenue = paidOrders.reduce((s, o) => s + o.amount, 0);
  const v = visitors.size;
  const startCount = Math.max(starts.size, paidOrders.length);
  return {
    visitors: v,
    scroll,
    ctaClicks: ctas.size,
    checkoutStarts: starts.size,
    paid: paidOrders.length,
    revenue,
    conversionRate: v ? paidOrders.length / v : 0,
    aov: paidOrders.length ? Math.round(revenue / paidOrders.length) : 0,
    checkoutAbandonRate: startCount ? 1 - paidOrders.length / startCount : 0,
    bumpTakeRate: paidOrders.length ? paidOrders.filter((o) => o.bumpIncluded).length / paidOrders.length : 0,
    earlyBounceRate: v ? Math.max(0, v - scroll[25]) / v : 0,
  };
}

export function groupBy<T>(items: T[], key: (t: T) => string): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const it of items) {
    const k = key(it);
    const arr = m.get(k);
    if (arr) arr.push(it);
    else m.set(k, [it]);
  }
  return m;
}

export function funnelByVariant(events: TrackEvent[], orders: OrderLite[]): Map<string, FunnelStats> {
  const ev = groupBy(events, (e) => e.variantId ?? "none");
  const or = groupBy(orders, (o) => o.variantId ?? "none");
  const keys = new Set([...ev.keys(), ...or.keys()]);
  const out = new Map<string, FunnelStats>();
  for (const k of keys) out.set(k, funnel(ev.get(k) ?? [], or.get(k) ?? []));
  return out;
}

export function funnelBySource(events: TrackEvent[], orders: OrderLite[]): Map<string, FunnelStats> {
  const ev = groupBy(events, (e) => e.source || "direct");
  const or = groupBy(orders, (o) => o.source || "direct");
  const keys = new Set([...ev.keys(), ...or.keys()]);
  const out = new Map<string, FunnelStats>();
  for (const k of keys) out.set(k, funnel(ev.get(k) ?? [], or.get(k) ?? []));
  return out;
}

export function pct(x: number, digits = 1): string {
  return `${(x * 100).toFixed(digits).replace(".", ",")} %`;
}
