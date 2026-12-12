// Répartition du trafic entre variantes et décision statistique.

export interface VariantWeight {
  id: string;
  weight: number;
  status: "active" | "paused" | "winner";
}

/** Hachage FNV-1a 32 bits ramené dans [0, 1). Déterministe : un visiteur voit toujours la même variante. */
export function hashToUnit(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0) / 0x1_0000_0000;
}

export function pickVariant<T extends VariantWeight>(visitorKey: string, variants: T[]): T | null {
  const winner = variants.find((v) => v.status === "winner");
  if (winner) return winner;
  const active = variants.filter((v) => v.status === "active" && v.weight > 0);
  if (active.length === 0) return null;
  const total = active.reduce((s, v) => s + v.weight, 0);
  const r = hashToUnit(visitorKey) * total;
  let acc = 0;
  for (const v of active) {
    acc += v.weight;
    if (r < acc) return v;
  }
  return active[active.length - 1];
}

/** Répartition égale : 50/50 ou 33/33/34. */
export function evenWeights(count: number): number[] {
  if (count <= 0) return [];
  const base = Math.floor(100 / count);
  const out = Array.from({ length: count }, () => base);
  out[out.length - 1] += 100 - base * count;
  return out;
}

/** Fonction de répartition de la loi normale centrée réduite (Abramowitz-Stegun 7.1.26). */
export function normalCdf(z: number): number {
  const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2);
  const a = [0.254829592, -0.284496736, 1.421413741, -1.453152027, 1.061405429];
  const poly = t * (a[0] + t * (a[1] + t * (a[2] + t * (a[3] + t * a[4]))));
  const erf = 1 - poly * Math.exp(-(z * z) / 2);
  return z >= 0 ? (1 + erf) / 2 : (1 - erf) / 2;
}

export interface VariantStats {
  id: string;
  visitors: number;
  conversions: number;
}

export function rate(s: VariantStats): number {
  return s.visitors > 0 ? s.conversions / s.visitors : 0;
}

/** Test z bilatéral de deux proportions. Renvoie la p-value. */
export function twoProportionPValue(a: VariantStats, b: VariantStats): number {
  if (a.visitors === 0 || b.visitors === 0) return 1;
  const p1 = rate(a);
  const p2 = rate(b);
  const pooled = (a.conversions + b.conversions) / (a.visitors + b.visitors);
  const se = Math.sqrt(pooled * (1 - pooled) * (1 / a.visitors + 1 / b.visitors));
  if (se === 0) return 1;
  const z = (p1 - p2) / se;
  return 2 * (1 - normalCdf(Math.abs(z)));
}

export interface Decision {
  leaderId: string | null;
  /** Variantes significativement moins bonnes que la meilleure : à couper. */
  losers: string[];
  /** true quand il ne reste qu'une variante gagnante. */
  concluded: boolean;
  reason: string;
}

export interface DecisionOptions {
  minVisitorsPerVariant?: number;
  minConversionsLeader?: number;
  confidence?: number;
}

/**
 * Élimine les variantes perdantes une fois le seuil statistique atteint.
 * Prudent par construction : sans assez de visites, on ne coupe rien.
 */
export function decide(stats: VariantStats[], opts: DecisionOptions = {}): Decision {
  const minVisitors = opts.minVisitorsPerVariant ?? 300;
  const minConv = opts.minConversionsLeader ?? 10;
  const alpha = 1 - (opts.confidence ?? 0.95);

  if (stats.length < 2) {
    return { leaderId: stats[0]?.id ?? null, losers: [], concluded: stats.length === 1, reason: "Une seule variante." };
  }
  const sorted = [...stats].sort((x, y) => rate(y) - rate(x));
  const leader = sorted[0];
  if (leader.conversions < minConv) {
    return { leaderId: leader.id, losers: [], concluded: false, reason: `Pas encore assez de ventes (${leader.conversions}/${minConv}).` };
  }
  const losers: string[] = [];
  for (const other of sorted.slice(1)) {
    if (other.visitors < minVisitors || leader.visitors < minVisitors) continue;
    if (twoProportionPValue(leader, other) < alpha) losers.push(other.id);
  }
  const concluded = losers.length === stats.length - 1;
  const reason = losers.length
    ? `La variante ${leader.id} convertit à ${(rate(leader) * 100).toFixed(1)} % ; ${losers.length} variante(s) nettement en dessous.`
    : "Pas encore de différence significative.";
  return { leaderId: leader.id, losers, concluded, reason };
}
