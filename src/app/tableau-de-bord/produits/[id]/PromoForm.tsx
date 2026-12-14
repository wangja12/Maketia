"use client";
import { useActionState } from "react";
import { createPromo } from "../../promo-actions.ts";

export function PromoForm({ productId }: { productId: string }) {
  const [state, action, pending] = useActionState(createPromo, null);
  return (
    <form action={action} className="promo-form">
      <input type="hidden" name="product_id" value={productId} />
      <div className="grid">
        <div><label htmlFor="pc-code">Code</label><input id="pc-code" name="code" required maxLength={20} placeholder="NOEL25" /></div>
        <div><label htmlFor="pc-pct">Réduction (%)</label><input id="pc-pct" name="percent" required inputMode="numeric" placeholder="20" /></div>
        <div><label htmlFor="pc-max">Utilisations max (vide = illimité)</label><input id="pc-max" name="max_uses" inputMode="numeric" /></div>
        <div><label htmlFor="pc-end">Dernier jour (facultatif)</label><input id="pc-end" name="ends_on" type="date" /></div>
      </div>
      <button type="submit" disabled={pending}>{pending ? "Création…" : "Créer le code"}</button>
      {state && <p className={state.ok ? "small ok-text" : "small error"} role="status">{state.ok ? state.message : state.error}</p>}
    </form>
  );
}
