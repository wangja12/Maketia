"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth/index.ts";
import { one, q } from "@/lib/db/index.ts";
import {
  AFFILIATE_CLOSE_NOTICE_DAYS,
  AFFILIATE_DEFAULT_BPS,
  effectiveAffiliateBps,
  isCategory,
  newAffiliateCode,
  parsePercentToBps,
  planRateChange,
  type AffiliateTerms,
} from "@/lib/core/affiliation.ts";

// Chaque action vérifie elle-même à qui appartient ce qu'elle modifie (pas de sécurité par ligne dans la base).

async function requireUser() {
  const user = await currentUser();
  if (!user) return redirect("/connexion");
  return user;
}

function str(fd: FormData, k: string): string {
  return String(fd.get(k) ?? "").trim();
}

function productPath(id: string) {
  return `/tableau-de-bord/produits/${id}`;
}

async function ownProduct(productId: string, userId: string) {
  return one<AffiliateTerms & { id: string; price_xof: number; status: string; affiliate_invite: string | null }>`
    select id, price_xof, status, affiliate_bps, affiliate_bps_next, affiliate_bps_next_at, affiliate_ends_at, affiliate_invite
    from products where id = ${productId} and creator_id = ${userId}`;
}

export type ActionResult = { ok: true; message: string } | { ok: false; error: string };

/** Ouvre, règle ou ferme l'affiliation d'un produit. */
export async function saveAffiliation(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const productId = str(fd, "product_id");
  const p = await ownProduct(productId, user.id);
  if (!p) return { ok: false, error: "Produit introuvable." };
  const category = str(fd, "category");
  if (!isCategory(category)) return { ok: false, error: "Choisis une catégorie : les affiliés cherchent par catégorie." };
  const notes = str(fd, "notes").slice(0, 2000) || null;
  const isPrivate = fd.get("private") === "on";
  const open = fd.get("open") === "on";
  const links = await one<{ n: number }>`
    select count(*)::int as n from affiliate_links where product_id = ${productId} and source = 'affiliate' and not blocked`;
  const hasAffiliates = (links?.n ?? 0) > 0;

  if (!open) {
    if (p.affiliate_bps == null) {
      await q`update products set category = ${category}, affiliate_notes = ${notes} where id = ${productId}`;
      revalidatePath(productPath(productId));
      return { ok: true, message: "Enregistré." };
    }
    if (hasAffiliates) {
      const ends = new Date(Date.now() + AFFILIATE_CLOSE_NOTICE_DAYS * 86_400_000).toISOString();
      await q`update products set category = ${category}, affiliate_notes = ${notes}, affiliate_ends_at = coalesce(affiliate_ends_at, ${ends}) where id = ${productId}`;
      revalidatePath(productPath(productId));
      return { ok: true, message: `L'affiliation se ferme dans ${AFFILIATE_CLOSE_NOTICE_DAYS} jours : tes affiliés ont le temps de retirer leurs liens.` };
    }
    await q`update products set category = ${category}, affiliate_notes = ${notes}, affiliate_bps = null, affiliate_bps_next = null,
      affiliate_bps_next_at = null, affiliate_ends_at = null where id = ${productId}`;
    revalidatePath(productPath(productId));
    return { ok: true, message: "Affiliation fermée." };
  }

  const bps = parsePercentToBps(str(fd, "percent") || String(AFFILIATE_DEFAULT_BPS / 100));
  if (bps == null) return { ok: false, error: "La part de l'affilié doit être entre 5 et 80 %." };
  const plan = planRateChange(p, bps, hasAffiliates);
  const invite = isPrivate ? (p.affiliate_invite ?? newAffiliateCode()) : p.affiliate_invite;
  await q`
    update products set category = ${category}, affiliate_notes = ${notes}, affiliate_private = ${isPrivate}, affiliate_invite = ${invite},
      affiliate_bps = ${plan.affiliate_bps}, affiliate_bps_next = ${plan.affiliate_bps_next},
      affiliate_bps_next_at = ${plan.affiliate_bps_next_at ? new Date(plan.affiliate_bps_next_at).toISOString() : null},
      affiliate_ends_at = null
    where id = ${productId}`;
  revalidatePath(productPath(productId));
  revalidatePath("/tableau-de-bord/affiliation");
  if (plan.affiliate_bps_next != null) {
    return { ok: true, message: "La baisse de part s'appliquera dans 7 jours, pour prévenir tes affiliés. Jusque-là, l'ancienne part reste en place." };
  }
  return { ok: true, message: p.status === "published" ? "Affiliation ouverte : ton produit est dans le catalogue." : "Enregistré. Le produit apparaîtra dans le catalogue une fois publié." };
}

/** Offre Maketia après l'achat, offre de départ, catégorie. */
export async function saveOfferSettings(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const productId = str(fd, "product_id");
  const p = await ownProduct(productId, user.id);
  if (!p) return { ok: false, error: "Produit introuvable." };
  const category = str(fd, "category");
  if (!isCategory(category)) return { ok: false, error: "Choisis une catégorie : elle évite qu'on propose un produit concurrent du tien." };
  const accepts = fd.get("accepts_maketia_offer") === "on";
  const exit = ["none", "own", "maketia"].includes(str(fd, "exit_offer")) ? str(fd, "exit_offer") : "none";
  let exitProductId: string | null = null;
  if (exit === "own") {
    const own = await one<{ id: string; price_xof: number }>`
      select id, price_xof from products
      where id::text = ${str(fd, "exit_product_id")} and creator_id = ${user.id} and id <> ${productId} and status = 'published'`;
    if (!own) return { ok: false, error: "Choisis un de tes produits en ligne pour l'offre de départ." };
    if (own.price_xof >= p.price_xof) return { ok: false, error: "L'offre de départ doit coûter moins cher que ce produit." };
    exitProductId = own.id;
  }
  await q`
    update products set category = ${category}, accepts_maketia_offer = ${accepts}, exit_offer = ${exit}, exit_product_id = ${exitProductId}
    where id = ${productId}`;
  revalidatePath(productPath(productId));
  return { ok: true, message: "Enregistré." };
}

/** Propriétaire de Maketia seulement : propose ce produit aux acheteurs des autres créateurs. */
export async function setMaketiaOffer(fd: FormData) {
  const user = await requireUser();
  const productId = str(fd, "product_id");
  const owner = await one<{ is_platform_owner: boolean }>`select is_platform_owner from profiles where id = ${user.id}`;
  if (!owner?.is_platform_owner) throw new Error("Réservé à Maketia.");
  await q`update products set maketia_offer = ${fd.get("on") === "1"} where id = ${productId} and creator_id = ${user.id}`;
  revalidatePath(productPath(productId));
}

/** Un affilié prend son lien pour un produit du catalogue (ou d'une invitation). */
export async function joinProduct(fd: FormData) {
  const user = await requireUser();
  const productId = str(fd, "product_id");
  const invite = str(fd, "cle");
  const p = await one<AffiliateTerms & { id: string; creator_id: string; status: string; affiliate_private: boolean; affiliate_invite: string | null }>`
    select id, creator_id, status, affiliate_private, affiliate_invite, affiliate_bps, affiliate_bps_next, affiliate_bps_next_at, affiliate_ends_at
    from products where id::text = ${productId}`;
  if (!p || p.status !== "published" || effectiveAffiliateBps(p) == null || p.affiliate_ends_at) throw new Error("Ce produit n'est pas ouvert à l'affiliation.");
  if (p.creator_id === user.id) throw new Error("C'est ton propre produit.");
  if (p.affiliate_private && (!invite || invite !== p.affiliate_invite)) throw new Error("Ce produit est réservé aux affiliés invités par le créateur.");
  for (let i = 0; i < 3; i++) {
    const row = await one<{ id: string }>`
      insert into affiliate_links (affiliate_id, product_id, code) values (${user.id}, ${p.id}, ${newAffiliateCode()})
      on conflict do nothing returning id`;
    if (row) break;
    const exists = await one<{ id: string }>`select id from affiliate_links where affiliate_id = ${user.id} and product_id = ${p.id}`;
    if (exists) break;
  }
  revalidatePath("/tableau-de-bord/affiliation");
  redirect("/tableau-de-bord/affiliation#mes-liens");
}

/** Le créateur fixe une part personnelle pour un affilié (partenariat), ou revient à la part du produit. */
export async function setPartnerRate(fd: FormData) {
  const user = await requireUser();
  const linkId = str(fd, "link_id");
  const raw = str(fd, "percent");
  const bps = raw ? parsePercentToBps(raw) : null;
  if (raw && bps == null) throw new Error("La part doit être entre 5 et 80 %.");
  const row = await one<{ product_id: string; bps_override: number | null }>`
    select l.product_id, l.bps_override from affiliate_links l join products p on p.id = l.product_id
    where l.id = ${linkId} and p.creator_id = ${user.id} and l.source = 'affiliate'`;
  if (!row) throw new Error("Affilié introuvable.");
  await q`update affiliate_links set bps_override = ${bps} where id = ${linkId}`;
  revalidatePath(productPath(row.product_id));
}

export async function setAffiliateBlocked(fd: FormData) {
  const user = await requireUser();
  const linkId = str(fd, "link_id");
  const row = await one<{ product_id: string }>`
    select l.product_id from affiliate_links l join products p on p.id = l.product_id
    where l.id = ${linkId} and p.creator_id = ${user.id} and l.source = 'affiliate'`;
  if (!row) throw new Error("Affilié introuvable.");
  await q`update affiliate_links set blocked = ${fd.get("blocked") === "1"} where id = ${linkId}`;
  revalidatePath(productPath(row.product_id));
}

/**
 * Marque une commission comme versée à la main : par le créateur qui a encaissé la vente,
 * ou par Maketia pour celles qu'elle doit (tant que les versements automatiques sont fermés).
 */
export async function markCommissionPaid(fd: FormData) {
  const user = await requireUser();
  const id = str(fd, "commission_id");
  const c = await one<{ payer: string; creator_id: string; product_id: string; payout_id: string | null; status: string }>`
    select c.payer, o.creator_id, o.product_id, c.payout_id, c.status from commissions c join orders o on o.id = c.order_id where c.id = ${id}`;
  if (!c || c.status !== "pending") throw new Error("Commission introuvable.");
  const owner = await one<{ is_platform_owner: boolean }>`select is_platform_owner from profiles where id = ${user.id}`;
  const allowed = (c.payer === "creator" && c.creator_id === user.id) || (c.payer === "platform" && owner?.is_platform_owner);
  if (!allowed) throw new Error("Tu ne peux pas modifier cette commission.");
  await q`update commissions set status = 'paid', paid_at = now() where id = ${id} and status = 'pending'`;
  revalidatePath(productPath(c.product_id));
  revalidatePath("/tableau-de-bord/affiliation");
}
