import "server-only";
import { one, q } from "../db/index.ts";
import { envOptional } from "../env.ts";
import { formatXof } from "../core/money.ts";
import { notifyCreator } from "./notify.ts";
import {
  COMMISSION_HOLD_HOURS,
  affiliateCodeFromCookie,
  effectiveAffiliateBps,
  newAffiliateCode,
  pickMaketiaOffer,
  referralBps,
  shareOf,
  type AffiliateTerms,
} from "../core/affiliation.ts";

export function maketiaReferralBps(): number {
  return referralBps(envOptional("MAKETIA_OFFER_SHARE_BPS") ?? undefined);
}

/**
 * Lien d'affilié retenu pour une commande : le dernier lien cliqué (cookie), s'il vise ce produit,
 * si l'affiliation est ouverte, si l'affilié n'est ni le créateur ni l'acheteur lui-même.
 */
export async function attributionFor(
  cookieHeader: string | null,
  productId: string,
  creatorId: string,
  buyerEmail: string,
): Promise<{ linkId: string; bps: number } | null> {
  const code = affiliateCodeFromCookie(cookieHeader);
  if (!code) return null;
  const row = await one<AffiliateTerms & { id: string; affiliate_id: string; bps_override: number | null; blocked: boolean; email: string; source: string; maketia_offer: boolean }>`
    select l.id, l.affiliate_id, l.bps_override, l.blocked, l.source, a.email,
           p.affiliate_bps, p.affiliate_bps_next, p.affiliate_bps_next_at, p.affiliate_ends_at, p.maketia_offer
    from affiliate_links l
    join products p on p.id = l.product_id
    join profiles a on a.id = l.affiliate_id
    where l.code = ${code} and l.product_id = ${productId}`;
  if (!row || row.blocked || row.affiliate_id === creatorId) return null;
  if (row.email.toLowerCase() === buyerEmail.toLowerCase()) return null;
  // Lien d'un créateur vers une offre Maketia : part fixe de Maketia.
  if (row.source === "referral") return row.maketia_offer ? { linkId: row.id, bps: maketiaReferralBps() } : null;
  const base = effectiveAffiliateBps(row);
  if (base == null) return null;
  return { linkId: row.id, bps: row.bps_override ?? base };
}

/** Lien du créateur vers une offre Maketia (offre de départ) : créé au besoin. */
export async function referralLink(creatorId: string, productId: string): Promise<string | null> {
  const existing = await one<{ code: string }>`select code from affiliate_links where affiliate_id = ${creatorId} and product_id = ${productId}`;
  if (existing) return existing.code;
  for (let i = 0; i < 3; i++) {
    const row = await one<{ code: string }>`
      insert into affiliate_links (affiliate_id, product_id, code, source)
      values (${creatorId}, ${productId}, ${newAffiliateCode()}, 'referral')
      on conflict do nothing returning code`;
    if (row) return row.code;
    const again = await one<{ code: string }>`select code from affiliate_links where affiliate_id = ${creatorId} and product_id = ${productId}`;
    if (again) return again.code;
  }
  return null;
}

/**
 * Enregistre les commissions d'une commande qui vient d'être payée. Idempotent (une commission par commande et par type).
 * Qui verse : Maketia si l'argent est passé par son compte, sinon le créateur qui a encaissé.
 */
export async function recordCommissions(orderId: string): Promise<void> {
  const o = await one<{
    id: string;
    amount_xof: number;
    payment_mode: string;
    affiliate_link_id: string | null;
    affiliate_bps: number | null;
    affiliate_id: string | null;
    referrer_id: string | null;
    referral_bps: number | null;
    paid_at: string | Date | null;
  }>`
    select o.id, o.amount_xof, o.payment_mode, o.affiliate_link_id, o.affiliate_bps, l.affiliate_id,
           o.referrer_id, o.referral_bps, o.paid_at
    from orders o left join affiliate_links l on l.id = o.affiliate_link_id
    where o.id = ${orderId} and o.status = 'paid'`;
  if (!o) return;
  const paidAt = o.paid_at ? new Date(o.paid_at) : new Date();
  const availableAt = new Date(paidAt.getTime() + COMMISSION_HOLD_HOURS * 3_600_000).toISOString();
  const payer = o.payment_mode === "platform" ? "platform" : "creator";
  if (o.affiliate_id && o.affiliate_bps) {
    const amount = shareOf(o.amount_xof, o.affiliate_bps);
    if (amount > 0) {
      await q`
        insert into commissions (order_id, beneficiary_id, kind, base_xof, bps, amount_xof, payer, available_at)
        values (${o.id}, ${o.affiliate_id}, 'affiliate', ${o.amount_xof}, ${o.affiliate_bps}, ${amount}, ${payer}, ${availableAt})
        on conflict (order_id, kind) do nothing`;
      await notifyCreator(o.affiliate_id, "sale", "Vente grâce à ton lien", `💰 Une vente vient de passer par ton lien d'affilié. Ta commission : ${formatXof(amount)}.`)
        .catch((e) => console.error("[commissions] notify", e));
    }
  }
  if (o.referrer_id && o.referral_bps) {
    const amount = shareOf(o.amount_xof, o.referral_bps);
    if (amount > 0) {
      await q`
        insert into commissions (order_id, beneficiary_id, kind, base_xof, bps, amount_xof, payer, available_at)
        values (${o.id}, ${o.referrer_id}, 'referral', ${o.amount_xof}, ${o.referral_bps}, ${amount}, 'platform', ${availableAt})
        on conflict (order_id, kind) do nothing`;
      await notifyCreator(
        o.referrer_id,
        "sale",
        "Offre Maketia prise par ton acheteur",
        `💰 Un de tes acheteurs a pris l'offre proposée par Maketia après son achat. Ta part : ${formatXof(amount)}.`,
      ).catch((e) => console.error("[commissions] notify", e));
    }
  }
}

type Candidate = { id: string; title: string; slug: string; price_xof: number; category: string | null; creator_id: string; upsell_description: string | null; headline: string | null };

async function maketiaCandidates(): Promise<Candidate[]> {
  return q<Candidate>`
    select p.id, p.title, p.slug, p.price_xof, p.category, p.creator_id, p.upsell_description,
           (select v.content->>'subheadline' from page_variants v where v.product_id = p.id and v.status <> 'paused' order by v.label limit 1) as headline
    from products p join profiles c on c.id = p.creator_id
    where p.maketia_offer and p.status = 'published' and c.is_platform_owner`;
}

export interface MaketiaOfferView {
  productId: string;
  title: string;
  pitch: string | null;
  priceXof: number;
  sharePercent: number;
}

/** Offre Maketia à montrer après un achat payé, ou null (créateur qui refuse, catégorie inconnue, déjà acheté…). */
export async function maketiaOfferAfter(order: {
  id: string;
  reference: string;
  kind: string;
  product_id: string;
  buyer_email: string;
  creator_id: string;
}): Promise<MaketiaOfferView | null> {
  if (order.kind !== "main") return null;
  const p = await one<{ category: string | null; accepts_maketia_offer: boolean; is_platform_owner: boolean }>`
    select p.category, p.accepts_maketia_offer, c.is_platform_owner
    from products p join profiles c on c.id = p.creator_id where p.id = ${order.product_id}`;
  if (!p || !p.accepts_maketia_offer || p.is_platform_owner) return null;
  const taken = await one<{ n: number }>`select count(*)::int as n from orders where parent_order_id = ${order.id} and kind = 'maketia' and status = 'paid'`;
  if (taken && taken.n > 0) return null;
  const bought = await q<{ product_id: string }>`
    select distinct product_id from orders where lower(buyer_email) = lower(${order.buyer_email}) and status = 'paid'`;
  const pick = pickMaketiaOffer(await maketiaCandidates(), {
    productId: order.product_id,
    category: p.category,
    boughtIds: bought.map((b) => b.product_id),
    seed: order.reference,
  });
  if (!pick) return null;
  return {
    productId: pick.id,
    title: pick.title,
    pitch: pick.headline ?? pick.upsell_description,
    priceXof: pick.price_xof,
    sharePercent: maketiaReferralBps() / 100,
  };
}

export interface ExitOfferView {
  title: string;
  pitch: string | null;
  priceXof: number;
  href: string;
}

/** Offre au visiteur qui part sans acheter, selon le choix du créateur. */
export async function exitOfferFor(product: { id: string; creator_id: string; price_xof: number }, seed: string): Promise<ExitOfferView | null> {
  const p = await one<{ exit_offer: string; exit_product_id: string | null; category: string | null }>`
    select exit_offer, exit_product_id, category from products where id = ${product.id}`;
  if (!p || p.exit_offer === "none") return null;
  if (p.exit_offer === "own") {
    if (!p.exit_product_id) return null;
    const own = await one<{ title: string; slug: string; price_xof: number; headline: string | null }>`
      select p.title, p.slug, p.price_xof,
             (select v.content->>'subheadline' from page_variants v where v.product_id = p.id and v.status <> 'paused' order by v.label limit 1) as headline
      from products p
      where p.id = ${p.exit_product_id} and p.creator_id = ${product.creator_id} and p.status = 'published' and p.id <> ${product.id}`;
    if (!own || own.price_xof >= product.price_xof) return null;
    return { title: own.title, pitch: own.headline, priceXof: own.price_xof, href: `/p/${own.slug}?src=depart` };
  }
  const pick = pickMaketiaOffer(await maketiaCandidates(), {
    productId: product.id,
    category: p.category,
    maxPriceXof: product.price_xof,
    seed,
  });
  if (!pick || pick.creator_id === product.creator_id) return null;
  const code = await referralLink(product.creator_id, pick.id);
  if (!code) return null;
  return { title: pick.title, pitch: pick.headline, priceXof: pick.price_xof, href: `/a/${code}?src=depart` };
}
