import { one, q } from "@/lib/db/index.ts";
import { fail, json, randomReference } from "@/lib/http.ts";
import { openPayment, planPayment } from "@/lib/services/checkout.ts";
import { clientIp, overLimit } from "@/lib/services/ratelimit.ts";

/**
 * Offre après paiement : l'acheteur qui vient de payer accepte l'offre affichée sur la page de remerciement.
 * La référence de la commande d'origine sert de clé (longue et aléatoire, connue seulement de l'acheteur).
 * Le Mobile Money ne permet pas de débiter sans nouvelle validation : on ouvre un second paiement,
 * avec le nom, l'e-mail et le téléphone déjà connus, pour que l'acheteur n'ait plus qu'à valider.
 */
export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return fail("Requête invalide.");
  }
  if (await overLimit("upsell", clientIp(req.headers), 20, 60)) return fail("Trop de tentatives. Réessaie dans une heure.", 429);
  const reference = String(body.reference ?? "");
  if (!/^MK-[A-Z0-9]{20}$/.test(reference)) return fail("Commande introuvable.", 404);

  const parent = await one<{
    id: string;
    status: string;
    kind: string;
    creator_id: string;
    product_id: string;
    buyer_email: string;
    buyer_name: string | null;
    buyer_phone: string | null;
    upsell_title: string | null;
    upsell_price_xof: number | null;
    upsell_product_id: string | null;
  }>`
    select o.id, o.status, o.kind, o.creator_id, o.product_id, o.buyer_email, o.buyer_name, o.buyer_phone,
           p.upsell_title, p.upsell_price_xof, p.upsell_product_id
    from orders o join products p on p.id = o.product_id
    where o.reference = ${reference}`;
  if (!parent || parent.kind !== "main") return fail("Commande introuvable.", 404);
  if (parent.status !== "paid") return fail("Le premier paiement n'est pas encore confirmé.", 409);
  if (!parent.upsell_title || parent.upsell_price_xof == null) return fail("Cette offre n'est plus disponible.", 410);

  const already = await one<{ n: number }>`
    select count(*)::int as n from orders where parent_order_id = ${parent.id} and kind = 'upsell' and status = 'paid'`;
  if (already && already.n > 0) return fail("Tu as déjà ajouté cette offre.", 409);

  // Produit livré : un autre produit publié du même créateur, sinon un service livré par le créateur.
  let productId = parent.product_id;
  let deliversAccess = false;
  if (parent.upsell_product_id) {
    const p = await one<{ id: string }>`
      select id from products where id = ${parent.upsell_product_id} and creator_id = ${parent.creator_id} and status = 'published'`;
    if (p) {
      productId = p.id;
      deliversAccess = true;
    }
  }

  const amount = parent.upsell_price_xof;
  const plan = await planPayment(parent.creator_id, amount);
  if (!plan.ok) return fail(plan.error, plan.status);

  const upsellRef = randomReference();
  try {
    await q`
      insert into orders (reference, product_id, creator_id, buyer_email, buyer_name, buyer_phone, amount_xof,
                          payment_mode, payment_provider, source, kind, parent_order_id, delivers_access)
      values (${upsellRef}, ${productId}, ${parent.creator_id}, ${parent.buyer_email}, ${parent.buyer_name}, ${parent.buyer_phone},
              ${amount}, ${plan.paymentMode}, ${plan.provider}, 'upsell', 'upsell', ${parent.id}, ${deliversAccess})`;
  } catch (error) {
    console.error("[upsell]", error);
    return fail("Impossible de créer la commande.", 500);
  }

  const opened = await openPayment(plan, {
    reference: upsellRef,
    amountXof: amount,
    email: parent.buyer_email,
    name: parent.buyer_name,
    phone: parent.buyer_phone,
    description: parent.upsell_title,
    metadata: { product_id: productId, upsell_of: reference },
  });
  return "url" in opened ? json({ url: opened.url, reference: upsellRef }) : fail(opened.error, 502);
}
