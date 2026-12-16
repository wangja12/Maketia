// Nouvelle tentative de paiement en un clic, depuis la page d'une commande non payée (solde insuffisant, code refusé,
// délai dépassé...). Une nouvelle commande reprend les mêmes informations ; l'ancienne est classée abandonnée.
import { NextResponse } from "next/server";
import { one, q } from "@/lib/db/index.ts";
import { randomReference } from "@/lib/http.ts";
import { openPayment, planPayment } from "@/lib/services/checkout.ts";
import { confirmPayment } from "@/lib/services/orders.ts";
import { clientIp, overLimit } from "@/lib/services/ratelimit.ts";
import { siteUrl } from "@/lib/env.ts";

// Un code court seulement dans l'adresse : la page affiche son propre texte (pas de message libre venu d'un lien).
type Code = "limite" | "encours" | "commande" | "ancienne" | "indisponible";
const back = (ref: string, err?: Code) => NextResponse.redirect(`${siteUrl()}/merci/${ref}${err ? `?erreur=${err}` : ""}`, 303);

export async function POST(req: Request) {
  const fd = await req.formData().catch(() => null);
  const reference = String(fd?.get("reference") ?? "");
  if (!/^MK-[A-Z0-9]{20}$/.test(reference)) return new NextResponse("Requête invalide.", { status: 400 });
  if (await overLimit("retry", clientIp(req.headers), 10, 60)) return back(reference, "limite");

  // Le paiement a peut-être fini par passer entre-temps.
  const status = await confirmPayment(reference).catch(() => "unknown");
  if (status === "paid") return back(reference);

  const old = await one<{ id: string; product_id: string; creator_id: string; amount_xof: number; buyer_email: string; buyer_name: string | null; buyer_phone: string | null;
    status: string; kind: string; title: string; product_status: string; age_minutes: number }>`
    select o.id, o.product_id, o.creator_id, o.amount_xof, o.buyer_email, o.buyer_name, o.buyer_phone, o.status, o.kind,
           p.title, p.status as product_status, extract(epoch from now() - o.created_at)::int / 60 as age_minutes
    from orders o join products p on p.id = o.product_id where o.reference = ${reference}`;
  if (!old || old.kind !== "main") return back(reference, "commande");
  if (old.status === "paid") return back(reference);
  if (old.status === "pending" && old.age_minutes < 10) return back(reference, "encours");
  if (old.age_minutes > 48 * 60 || old.product_status !== "published") return back(reference, "ancienne");

  const plan = await planPayment(old.creator_id, old.amount_xof);
  if (!plan.ok) return back(reference, "indisponible");

  const fresh = randomReference();
  await q`
    insert into orders (reference, product_id, creator_id, variant_id, visitor_id, buyer_email, buyer_name, buyer_phone,
                        amount_xof, bump_included, discount_id, discount_reserved, payment_mode, payment_provider, source,
                        affiliate_link_id, affiliate_bps, ad_context, personalization, creation_input_path, creation_input_name, answers, buyer_country)
    select ${fresh}, product_id, creator_id, variant_id, visitor_id, buyer_email, buyer_name, buyer_phone,
           amount_xof, bump_included, discount_id, discount_reserved, ${plan.paymentMode}, ${plan.provider}, source,
           affiliate_link_id, affiliate_bps, ad_context, personalization, creation_input_path, creation_input_name, answers, buyer_country
    from orders where id = ${old.id}`;
  // La place du code promo passe à la nouvelle commande : l'ancienne ne la rend pas.
  await q`update orders set status = 'abandoned', discount_reserved = false, recovery_sent_at = coalesce(recovery_sent_at, now()) where id = ${old.id} and status <> 'paid'`;

  const opened = await openPayment(plan, {
    reference: fresh,
    amountXof: old.amount_xof,
    email: old.buyer_email,
    name: old.buyer_name,
    phone: old.buyer_phone,
    description: old.title,
    metadata: { product_id: old.product_id, retry_of: reference },
  });
  if ("url" in opened) return NextResponse.redirect(opened.url, 303);
  console.error("[reessayer]", opened.error);
  return back(fresh, "indisponible");
}
