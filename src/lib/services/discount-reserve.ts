import "server-only";
// Réservation atomique des codes promo : la place est prise au début du paiement, en une seule requête qui échoue
// si le code est épuisé. Deux acheteurs au même instant ne peuvent donc pas dépasser la limite d'utilisations.
import { q } from "../db/index.ts";

/** Prend une place sur le code. false si le code est épuisé ou déjà utilisé (code de relance). */
export async function reserveDiscount(discountId: string): Promise<boolean> {
  const rows = await q`
    update discounts set
      uses = uses + 1,
      used_at = case when kind = 'recovery' then now() else used_at end
    where id = ${discountId}
      and (expires_at is null or expires_at > now())
      and (kind <> 'recovery' or used_at is null)
      and (kind = 'recovery' or max_uses is null or uses < max_uses)
    returning id`;
  return rows.length > 0;
}

/** Rend une place prise sans qu'aucune commande n'ait été créée (erreur juste après la réservation). */
export async function giveBackDiscount(discountId: string): Promise<void> {
  await q`
    update discounts set
      uses = greatest(uses - 1, 0),
      used_at = case when kind = 'recovery' then null else used_at end
    where id = ${discountId}`;
}

/** Rend la place d'une commande qui n'a pas été payée (échec, abandon). Sans effet si déjà rendue ou payée. */
export async function releaseDiscount(orderRef: { id?: string; reference?: string }): Promise<void> {
  const rows = await q<{ discount_id: string }>`
    update orders set discount_reserved = false
    where (id::text = ${orderRef.id ?? ""} or reference = ${orderRef.reference ?? ""})
      and discount_reserved and status <> 'paid' and discount_id is not null
    returning discount_id`;
  if (rows.length) await giveBackDiscount(rows[0].discount_id);
}
