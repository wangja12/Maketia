import { one, q } from "@/lib/db/index.ts";
import { fail, json, randomReference } from "@/lib/http.ts";
import { openPayment, planPayment } from "@/lib/services/checkout.ts";
import { clientIp, overLimit } from "@/lib/services/ratelimit.ts";
import { maketiaOfferAfter, maketiaReferralBps } from "@/lib/services/affiliation.ts";

/**
 * Offre Maketia après l'achat : l'acheteur d'un créateur prend un produit de Maketia.
 * L'offre est recalculée ici (jamais prise telle quelle du navigateur) et le créateur qui a amené l'acheteur touche sa part.
 */
export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return fail("Requête invalide.");
  }
  if (await overLimit("offre-maketia", clientIp(req.headers), 20, 60)) return fail("Trop de tentatives. Réessaie dans une heure.", 429);
  const reference = String(body.reference ?? "");
  const productId = String(body.productId ?? "");
  if (!/^MK-[A-Z0-9]{20}$/.test(reference)) return fail("Commande introuvable.", 404);

  const parent = await one<{
    id: string;
    reference: string;
    status: string;
    kind: string;
    creator_id: string;
    product_id: string;
    buyer_email: string;
    buyer_name: string | null;
    buyer_phone: string | null;
  }>`
    select id, reference, status, kind, creator_id, product_id, buyer_email, buyer_name, buyer_phone
    from orders where reference = ${reference}`;
  if (!parent || parent.kind !== "main") return fail("Commande introuvable.", 404);
  if (parent.status !== "paid") return fail("Le premier paiement n'est pas encore confirmé.", 409);

  const offer = await maketiaOfferAfter(parent);
  if (!offer || offer.productId !== productId) return fail("Cette offre n'est plus disponible.", 410);
  const product = await one<{ id: string; creator_id: string; title: string; price_xof: number }>`
    select id, creator_id, title, price_xof from products where id = ${offer.productId}`;
  if (!product) return fail("Cette offre n'est plus disponible.", 410);

  const plan = await planPayment(product.creator_id, product.price_xof);
  if (!plan.ok) return fail(plan.error, plan.status);

  const ref = randomReference();
  try {
    await q`
      insert into orders (reference, product_id, creator_id, buyer_email, buyer_name, buyer_phone, amount_xof,
                          payment_mode, payment_provider, source, kind, parent_order_id, referrer_id, referral_bps)
      values (${ref}, ${product.id}, ${product.creator_id}, ${parent.buyer_email}, ${parent.buyer_name}, ${parent.buyer_phone},
              ${product.price_xof}, ${plan.paymentMode}, ${plan.provider}, 'offre-maketia', 'maketia', ${parent.id},
              ${parent.creator_id}, ${maketiaReferralBps()})`;
  } catch (error) {
    console.error("[offre-maketia]", error);
    return fail("Impossible de créer la commande.", 500);
  }
  const opened = await openPayment(plan, {
    reference: ref,
    amountXof: product.price_xof,
    email: parent.buyer_email,
    name: parent.buyer_name,
    phone: parent.buyer_phone,
    description: product.title,
    metadata: { product_id: product.id, offer_of: reference },
  });
  return "url" in opened ? json({ url: opened.url, reference: ref }) : fail(opened.error, 502);
}
