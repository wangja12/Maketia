// Sélection des paniers abandonnés à relancer.

export interface PendingOrder {
  id: string;
  productId: string;
  buyerEmail: string;
  status: "pending" | "paid" | "failed" | "abandoned" | "refunded";
  createdAt: Date;
  recoverySentAt: Date | null;
}

export interface RecoveryOptions {
  delayMinutes?: number;
  maxAgeHours?: number;
}

/**
 * Une commande est relancée une seule fois, entre 30 minutes et 48 heures après le début du paiement,
 * et seulement si la même personne n'a pas fini par acheter le même produit.
 */
export function selectRecoverable(orders: PendingOrder[], now: Date, opts: RecoveryOptions = {}): PendingOrder[] {
  const delay = (opts.delayMinutes ?? 30) * 60_000;
  const maxAge = (opts.maxAgeHours ?? 48) * 3_600_000;
  const paid = new Set(
    orders.filter((o) => o.status === "paid").map((o) => `${o.productId}|${o.buyerEmail.toLowerCase()}`),
  );
  const seen = new Set<string>();
  const out: PendingOrder[] = [];
  const sorted = [...orders].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  for (const o of sorted) {
    if (o.status !== "pending" && o.status !== "failed") continue;
    if (o.recoverySentAt) continue;
    const age = now.getTime() - o.createdAt.getTime();
    if (age < delay || age > maxAge) continue;
    const key = `${o.productId}|${o.buyerEmail.toLowerCase()}`;
    if (paid.has(key) || seen.has(key)) continue;
    seen.add(key);
    out.push(o);
  }
  return out;
}

/** Code promo court et lisible, ex. "RETOUR-7K2Q". */
export function recoveryCode(random: () => number = Math.random): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 4; i++) s += alphabet[Math.floor(random() * alphabet.length)];
  return `RETOUR-${s}`;
}
