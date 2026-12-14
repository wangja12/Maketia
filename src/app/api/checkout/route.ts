import { one, q } from "@/lib/db/index.ts";
import { fail, json, randomReference } from "@/lib/http.ts";
import { isEmail, normalizeEmail, normalizePhone } from "@/lib/core/validation.ts";
import { orderTotal, percentOf } from "@/lib/core/money.ts";
import { openPayment, planPayment } from "@/lib/services/checkout.ts";
import { spamReason } from "@/lib/core/antispam.ts";
import { clientIp, overLimit } from "@/lib/services/ratelimit.ts";
import { attributionFor } from "@/lib/services/affiliation.ts";
import { parseAdContext } from "@/lib/core/adtracking.ts";

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return fail("Requête invalide.");
  }
  if (spamReason({ honeypot: body.site_web, elapsedMs: body.elapsedMs })) return fail("Envoi refusé. Recharge la page et réessaie.");
  if (await overLimit("checkout", clientIp(req.headers), 20, 60)) return fail("Trop de tentatives de paiement. Réessaie dans une heure.", 429);
  const productId = String(body.productId ?? "");
  const email = normalizeEmail(String(body.email ?? ""));
  const name = String(body.name ?? "").trim().slice(0, 120) || null;
  const phone = body.phone ? normalizePhone(String(body.phone)) : null;
  if (!isEmail(email)) return fail("Adresse e-mail invalide.");
  if (body.phone && !phone) return fail("Numéro de téléphone invalide.");

  const product = await one<{ id: string; creator_id: string; title: string; price_xof: number; bump_price_xof: number | null; status: string }>`
    select id, creator_id, title, price_xof, bump_price_xof, status from products where id::text = ${productId}`;
  if (!product || product.status !== "published") return fail("Produit indisponible.", 404);

  const bump = body.bump === true && product.bump_price_xof != null;
  let amount = orderTotal(product.price_xof, product.bump_price_xof, bump);

  let discountId: string | null = null;
  const code = String(body.code ?? "").trim().toUpperCase();
  if (code) {
    const d = await one<{ id: string; percent: number; buyer_email: string | null; expires_at: string | Date; used_at: string | Date | null }>`
      select id, percent, buyer_email, expires_at, used_at from discounts where product_id = ${product.id} and code = ${code}`;
    const valid = d && !d.used_at && new Date(d.expires_at) > new Date() && (!d.buyer_email || d.buyer_email.toLowerCase() === email);
    if (valid) {
      amount -= percentOf(amount, d.percent * 100);
      discountId = d.id;
    }
  }

  const plan = await planPayment(product.creator_id, amount);
  if (!plan.ok) return fail(plan.error, plan.status);
  const { provider, paymentMode } = plan;

  // Affilié : dernier lien cliqué sur ce produit (cookie posé par /a/<code>), part figée au moment de la commande.
  const aff = await attributionFor(req.headers.get("cookie"), product.id, product.creator_id, email);

  const reference = randomReference();
  const adContext = parseAdContext(body.ads, {
    ip: clientIp(req.headers),
    ua: req.headers.get("user-agent") ?? undefined,
    vid: typeof body.visitorId === "string" ? body.visitorId : null,
  });
  const variantId = typeof body.variantId === "string" && body.variantId ? body.variantId : null;
  const visitorId = typeof body.visitorId === "string" ? body.visitorId.slice(0, 64) : null;
  const source = typeof body.source === "string" ? body.source.slice(0, 64) : null;

  try {
    await q`
      insert into orders (reference, product_id, creator_id, variant_id, visitor_id, buyer_email, buyer_name, buyer_phone,
                          amount_xof, bump_included, discount_id, payment_mode, payment_provider, source,
                          affiliate_link_id, affiliate_bps, ad_context)
      values (${reference}, ${product.id}, ${product.creator_id},
              (select id from page_variants where id::text = ${variantId} and product_id = ${product.id}),
              ${visitorId}, ${email}, ${name}, ${phone}, ${amount}, ${bump}, ${discountId}, ${paymentMode}, ${provider}, ${source},
              ${aff?.linkId ?? null}, ${aff?.bps ?? null}, ${adContext ? JSON.stringify(adContext) : null}::jsonb)`;
  } catch (error) {
    console.error("[checkout]", error);
    return fail("Impossible de créer la commande.", 500);
  }
  if (visitorId) {
    await q`
      insert into events (product_id, variant_id, visitor_id, type, source)
      values (${product.id}, (select id from page_variants where id::text = ${variantId} and product_id = ${product.id}),
              ${visitorId}, 'checkout_start', ${source})`;
  }

  const opened = await openPayment(plan, {
    reference,
    amountXof: amount,
    email,
    name,
    phone,
    description: product.title,
    metadata: { product_id: product.id, bump },
  });
  return "url" in opened ? json({ url: opened.url, reference }) : fail(opened.error, 502);
}
