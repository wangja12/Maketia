import { one } from "@/lib/db/index.ts";
import { fail, json } from "@/lib/http.ts";
import { clientIp, overLimit } from "@/lib/services/ratelimit.ts";
import { cleanPromoCode, discountValid, type DiscountRow } from "@/lib/core/promo.ts";

/** Vérifie un code promo saisi sur la page, pour afficher le nouveau prix. Le prix final est toujours recalculé au paiement. */
export async function POST(req: Request) {
  if (await overLimit("promo-check", clientIp(req.headers), 30, 60)) return fail("Trop d'essais. Réessaie dans une heure.", 429);
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const code = cleanPromoCode(body.code);
  const productId = String(body.productId ?? "");
  if (!code) return json({ ok: false, error: "Ce code n'est pas valable." });
  const d = await one<DiscountRow>`
    select d.kind, d.percent, d.buyer_email, d.expires_at, d.used_at, d.max_uses, d.uses
    from discounts d join products p on p.id = d.product_id
    where d.product_id::text = ${productId} and d.code = ${code} and p.status = 'published'`;
  if (!d) return json({ ok: false, error: "Ce code n'est pas valable." });
  if (!discountValid(d, null)) return json({ ok: false, error: "Ce code a expiré ou n'est plus disponible." });
  // Un code de relance ne vaut que pour l'adresse à laquelle il a été envoyé : vérifié au paiement.
  return json({ ok: true, percent: d.percent, code, personal: d.kind === "recovery" });
}
