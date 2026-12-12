// Montants en francs CFA (XOF). Le XOF n'a pas de sous-unité : on manipule des entiers.

export const CURRENCY = "XOF" as const;

/** Frais Paystack Côte d'Ivoire, hors taxes, en points de base (1 % = 100). */
export const PAYSTACK_FEES_BPS = {
  mobile_money: 195,
  card_local: 320,
  card_international: 380,
} as const;

export type FeeChannel = keyof typeof PAYSTACK_FEES_BPS;

export function assertXof(amount: number): number {
  if (!Number.isInteger(amount) || amount < 0) {
    throw new Error(`Montant XOF invalide : ${amount}`);
  }
  return amount;
}

/** "10 000 FCFA" */
export function formatXof(amount: number): string {
  const n = Math.round(amount);
  const sign = n < 0 ? "-" : "";
  const digits = String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${sign}${digits} FCFA`;
}

/**
 * Paystack demande le montant dans la « sous-unité » de la devise.
 * Le XOF n'en a pas, mais la doc Paystack impose quand même de multiplier par 100.
 */
export function toPaystackAmount(xof: number): number {
  return assertXof(xof) * 100;
}

export function fromPaystackAmount(subunits: number): number {
  return Math.round(subunits / 100);
}

export function percentOf(amount: number, bps: number): number {
  return Math.round((amount * bps) / 10_000);
}

export function estimatePaymentFee(amount: number, channel: FeeChannel): number {
  return percentOf(assertXof(amount), PAYSTACK_FEES_BPS[channel]);
}

export interface Split {
  total: number;
  platform: number;
  creator: number;
}

/** Commission de la plateforme (en points de base) sur le montant payé. */
export function computeSplit(total: number, commissionBps: number): Split {
  assertXof(total);
  if (!Number.isInteger(commissionBps) || commissionBps < 0 || commissionBps > 10_000) {
    throw new Error(`Commission invalide : ${commissionBps}`);
  }
  const platform = percentOf(total, commissionBps);
  return { total, platform, creator: total - platform };
}

/** Total du panier avec l'order bump éventuel. */
export function orderTotal(price: number, bumpPrice: number | null, bumpIncluded: boolean): number {
  assertXof(price);
  if (!bumpIncluded || bumpPrice == null) return price;
  return price + assertXof(bumpPrice);
}
