import { adminClient } from "@/lib/supabase/admin.ts";
import { fail, json, randomReference } from "@/lib/http.ts";
import { isEmail, normalizeEmail, normalizePhone } from "@/lib/core/validation.ts";
import { orderTotal, percentOf } from "@/lib/core/money.ts";
import { initializeTransaction, PaymentNotAllowed, routeFor } from "@/lib/services/paystack.ts";
import { creatorPaymentProfile } from "@/lib/services/orders.ts";
import { siteUrl } from "@/lib/env.ts";

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return fail("Requête invalide.");
  }
  const productId = String(body.productId ?? "");
  const email = normalizeEmail(String(body.email ?? ""));
  const name = String(body.name ?? "").trim().slice(0, 120) || null;
  const phone = body.phone ? normalizePhone(String(body.phone)) : null;
  if (!isEmail(email)) return fail("Adresse e-mail invalide.");
  if (body.phone && !phone) return fail("Numéro de téléphone invalide.");

  const db = adminClient();
  const { data: product } = await db
    .from("products")
    .select("id, creator_id, title, price_xof, bump_price_xof, status")
    .eq("id", productId)
    .single();
  if (!product || product.status !== "published") return fail("Produit indisponible.", 404);

  const bump = body.bump === true && product.bump_price_xof != null;
  let amount = orderTotal(product.price_xof, product.bump_price_xof, bump);

  let discountId: string | null = null;
  const code = String(body.code ?? "").trim().toUpperCase();
  if (code) {
    const { data: d } = await db
      .from("discounts")
      .select("id, percent, buyer_email, expires_at, used_at")
      .eq("product_id", product.id)
      .eq("code", code)
      .single();
    const valid = d && !d.used_at && new Date(d.expires_at) > new Date() && (!d.buyer_email || d.buyer_email.toLowerCase() === email);
    if (valid) {
      amount -= percentOf(amount, d.percent * 100);
      discountId = d.id;
    }
  }

  const creator = await creatorPaymentProfile(product.creator_id);
  if (!creator) return fail("Vendeur introuvable.", 404);

  let route;
  try {
    route = await routeFor(creator, amount);
  } catch (e) {
    if (e instanceof PaymentNotAllowed) return fail("Le paiement n'est pas encore ouvert pour ce produit.", 503);
    throw e;
  }

  const reference = randomReference();
  const variantId = typeof body.variantId === "string" && body.variantId ? body.variantId : null;
  const visitorId = typeof body.visitorId === "string" ? body.visitorId.slice(0, 64) : null;
  const source = typeof body.source === "string" ? body.source.slice(0, 64) : null;

  const { error } = await db.from("orders").insert({
    reference,
    product_id: product.id,
    creator_id: product.creator_id,
    variant_id: variantId,
    visitor_id: visitorId,
    buyer_email: email,
    buyer_name: name,
    buyer_phone: phone,
    amount_xof: amount,
    bump_included: bump,
    discount_id: discountId,
    payment_mode: creator.payment_mode,
    source,
  });
  if (error) {
    console.error("[checkout]", error);
    return fail("Impossible de créer la commande.", 500);
  }
  if (visitorId) {
    await db.from("events").insert({ product_id: product.id, variant_id: variantId, visitor_id: visitorId, type: "checkout_start", source });
  }

  try {
    const tx = await initializeTransaction(route, {
      email,
      amountXof: amount,
      reference,
      callbackUrl: `${siteUrl()}/merci/${reference}`,
      metadata: { product_id: product.id, product_title: product.title, bump },
    });
    return json({ url: tx.authorization_url, reference });
  } catch (e) {
    console.error("[checkout] paystack", e);
    await db.from("orders").update({ status: "failed" }).eq("reference", reference);
    return fail("Le service de paiement ne répond pas. Réessaie dans un instant.", 502);
  }
}
