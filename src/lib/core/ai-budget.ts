// Plafond mensuel d'actions IA par créateur (tests/ai-budget.test.ts). Ce n'est pas un abonnement :
// juste une limite pour qu'un compte qui ne vend pas encore ne coûte presque rien en IA.

export const DEFAULT_AI_ACTIONS_NO_SALES = 30;
export const DEFAULT_AI_ACTIONS_WITH_SALES = 300;

export function aiMonthlyLimit(paidSales: number, o: { noSales?: number; withSales?: number } = {}): number {
  const none = o.noSales && o.noSales > 0 ? Math.floor(o.noSales) : DEFAULT_AI_ACTIONS_NO_SALES;
  const some = o.withSales && o.withSales > 0 ? Math.floor(o.withSales) : DEFAULT_AI_ACTIONS_WITH_SALES;
  return paidSales > 0 ? Math.max(none, some) : none;
}

/** Coût estimé en dollars, seulement si les prix par million de jetons sont donnés (sinon null : on n'invente pas). */
export function estimateCostUsd(inputTokens: number, outputTokens: number, priceInPerM: number | null, priceOutPerM: number | null): number | null {
  if (priceInPerM === null || priceOutPerM === null || !Number.isFinite(priceInPerM) || !Number.isFinite(priceOutPerM)) return null;
  return (inputTokens / 1e6) * priceInPerM + (outputTokens / 1e6) * priceOutPerM;
}
