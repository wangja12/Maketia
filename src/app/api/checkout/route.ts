import { giveBackDiscount, reserveDiscount } from "@/lib/services/discount-reserve.ts";
import { turnstileOk } from "@/lib/services/turnstile.ts";
import { one, q } from "@/lib/db/index.ts";
import { fail, json, randomReference } from "@/lib/http.ts";
import { isEmail, normalizeEmail, normalizePhone } from "@/lib/core/validation.ts";
import { orderTotal, percentOf } from "@/lib/core/money.ts";
import { openPayment, planPayment } from "@/lib/services/checkout.ts";
import { spamReason } from "@/lib/core/antispam.ts";
import { clientIp, overLimit } from "@/lib/services/ratelimit.ts";
import { attributionFor } from "@/lib/services/affiliation.ts";
import { parseAdContext } from "@/lib/core/adtracking.ts";
import { discountValid, type DiscountRow } from "@/lib/core/promo.ts";
import { cleanPersonalName, parseCreation, parsePersonalization } from "@/lib/core/made-to-order.ts";
import { checkAnswers, effectivePrice, parseCheckoutFields } from "@/lib/core/selling.ts";
import { verifyToken } from "@/lib/core/tokens.ts";
import { env } from "@/lib/env.ts";
import { zoneForPhone, zoneOpen } from "@/lib/core/currency-zone.ts";
import { jekoMethod, needsPhone, parsePayMethod } from "@/lib/core/pay-methods.ts";

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return fail("Requête invalide.");
  }
  if (spamReason({ honeypot: body.site_web, elapsedMs: body.elapsedMs })) return fail("Envoi refusé. Recharge la page et réessaie.");
  if (await overLimit("checkout", clientIp(req.headers), 20, 60)) return fail("Trop de tentatives de paiement. Réessaie dans une heure.", 429);
  if (!(await turnstileOk(body.turnstile, clientIp(req.headers)))) return fail("Vérification anti-robots échouée. Recharge la page et réessaie.");
  const productId = String(body.productId ?? "");
  const email = normalizeEmail(String(body.email ?? ""));
  const name = String(body.name ?? "").trim().slice(0, 120) || null;
  const phone = body.phone ? normalizePhone(String(body.phone)) : null;
  if (!isEmail(email)) return fail("Adresse e-mail invalide.");
  if (body.phone && !phone) return fail("Numéro de téléphone invalide.");
  if (needsPhone(parsePayMethod(body.method)) && !phone) return fail("Écris le numéro qui va payer.");
  // Cameroun, Gabon, Congo, Tchad, Centrafrique, Guinée équatoriale : ouvert quand le partenaire prend le franc CFA d'Afrique centrale.
  if (!zoneOpen(zoneForPhone(phone), process.env.ENABLE_XAF === "true")) return fail("Le paiement depuis ton pays arrive bientôt sur Maketia. Tu peux payer par carte ou avec un numéro d'Afrique de l'Ouest.");

  const product = await one<{ id: string; creator_id: string; title: string; price_xof: number; bump_price_xof: number | null; status: string; personalization: unknown; creation: unknown; creation_key_enc: string | null;
    sale_price_xof: number | null; sale_ends_at: Date | null; sale_renew_days: number | null; checkout_fields: unknown; sales_limit: number | null }>`
    select id, creator_id, title, price_xof, bump_price_xof, status, personalization, creation, creation_key_enc,
           sale_price_xof, sale_ends_at, sale_renew_days, checkout_fields, sales_limit
    from products where id::text = ${productId}`;
  if (!product || product.status !== "published") return fail("Produit indisponible.", 404);

  // Limite de ventes fixée par le créateur.
  if (product.sales_limit) {
    const sold = await one<{ n: number }>`select count(*)::int as n from orders where product_id = ${product.id} and status = 'paid' and kind = 'main'`;
    if ((sold?.n ?? 0) >= product.sales_limit) return fail("Désolé, il n'y a plus de place : toutes les places ont été vendues.", 409);
  }
  // Questions du créateur au paiement.
  const checked = checkAnswers(parseCheckoutFields(product.checkout_fields), body.answers);
  if (!checked.ok) return fail(checked.error);

  // Produit personnalisé : le prénom à écrire dans le livre.
  const personal = parsePersonalization(product.personalization);
  let personalName: string | null = null;
  if (personal) {
    personalName = cleanPersonalName(body.personalName);
    if (!personalName) return fail(`${personal.label} : écris un prénom (lettres seulement, 40 caractères au plus).`);
  }
  // Produit fait sur commande : le fichier joint juste avant (plan de maison…), vérifié par son jeton signé.
  let input: { path: string; name: string } | null = null;
  if (parseCreation(product.creation)) {
    if (!product.creation_key_enc) return fail("Ce produit n'est pas encore prêt à être commandé. Le créateur doit terminer ses réglages.", 409);
    const claims = typeof body.inputToken === "string"
      ? await verifyToken<{ exp: number; k?: string; p?: string; path?: string; n?: string }>(body.inputToken, env("DOWNLOAD_TOKEN_SECRET"))
      : null;
    if (!claims || claims.k !== "input" || claims.p !== product.id || !claims.path || !claims.n) return fail("Joins ton fichier avant de payer.");
    input = { path: claims.path, name: claims.n };
  }

  const bump = body.bump === true && product.bump_price_xof != null;
  // Prix promo en cours (date de fin et renouvellement compris) : toujours recalculé ici, jamais pris du navigateur.
  let amount = orderTotal(effectivePrice(product).price, product.bump_price_xof, bump);

  let discountId: string | null = null;
  const code = String(body.code ?? "").trim().toUpperCase();
  if (code) {
    const d = await one<DiscountRow & { id: string }>`
      select id, kind, percent, buyer_email, expires_at, used_at, max_uses, uses from discounts where product_id = ${product.id} and code = ${code}`;
    // Place prise tout de suite (compteur atomique) : un code limité ne peut pas servir plus de fois que prévu.
    if (d && discountValid(d, email) && (await reserveDiscount(d.id))) {
      amount -= percentOf(amount, d.percent * 100);
      discountId = d.id;
    }
  }

  const plan = await planPayment(product.creator_id, amount);
  if (!plan.ok) {
    if (discountId) await giveBackDiscount(discountId);
    return fail(plan.error, plan.status);
  }
  const { provider, paymentMode } = plan;
  // Jèko demande le moyen à l'avance et ne prend pas la carte : on le dit avant de créer la commande.
  if (provider === "jeko" && !jekoMethod(parsePayMethod(body.method))) {
    if (discountId) await giveBackDiscount(discountId);
    return fail("Choisis Wave, Orange Money, MTN ou Moov pour payer.");
  }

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
      insert into orders (reference, product_id, creator_id, variant_id, visitor_id, buyer_email, buyer_name, buyer_phone, wa_optin,
                          amount_xof, bump_included, discount_id, discount_reserved, payment_mode, payment_provider, source,
                          affiliate_link_id, affiliate_bps, ad_context, personalization, creation_input_path, creation_input_name, answers, buyer_country)
      values (${reference}, ${product.id}, ${product.creator_id},
              (select id from page_variants where id::text = ${variantId} and product_id = ${product.id}),
              ${visitorId}, ${email}, ${name}, ${phone}, ${!!phone}, ${amount}, ${bump}, ${discountId}, ${!!discountId}, ${paymentMode}, ${provider}, ${source},
              ${aff?.linkId ?? null}, ${aff?.bps ?? null}, ${adContext ? JSON.stringify(adContext) : null}::jsonb,
              ${personalName}, ${input?.path ?? null}, ${input?.name ?? null}, ${checked.answers ? JSON.stringify(checked.answers) : null}::jsonb, ${zoneForPhone(phone)?.country ?? null})`;
  } catch (error) {
    console.error("[checkout]", error);
    if (discountId) await giveBackDiscount(discountId);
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
    method: parsePayMethod(body.method),
  });
  return "url" in opened ? json({ url: opened.url, reference }) : fail(opened.error, 502);
}
