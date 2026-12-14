import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth/index.ts";
import { one, q } from "@/lib/db/index.ts";
import { siteUrl } from "@/lib/env.ts";
import { formatXof } from "@/lib/core/money.ts";
import { CATEGORIES, bpsLabel, categoryLabel, effectiveAffiliateBps, isCategory, shareMessage, shareOf, type AffiliateTerms } from "@/lib/core/affiliation.ts";
import { joinProduct, markCommissionPaid } from "../affiliation-actions.ts";
import { CopyButton } from "./CopyButton.tsx";

export const metadata = { title: "Affiliation" };
export const dynamic = "force-dynamic";

type CatalogRow = AffiliateTerms & {
  id: string;
  title: string;
  slug: string;
  price_xof: number;
  category: string | null;
  affiliate_notes: string | null;
  affiliate_private: boolean;
  affiliate_invite: string | null;
  creator: string | null;
  sales_30d: number;
};

export default async function AffiliationPage({ searchParams }: { searchParams: Promise<{ categorie?: string; produit?: string; cle?: string }> }) {
  const user = await currentUser();
  if (!user) return redirect("/connexion?next=/tableau-de-bord/affiliation");
  const sp = await searchParams;
  const cat = isCategory(sp.categorie) ? sp.categorie : null;
  const now = new Date();

  const [profile, links, sums, catalogRaw, invited] = await Promise.all([
    one<{ payout_phone: string | null; is_platform_owner: boolean }>`select payout_phone, is_platform_owner from profiles where id = ${user.id}`,
    q<{ id: string; code: string; clicks: number; blocked: boolean; source: string; title: string; slug: string; headline: string | null; sales: number; earned: number }>`
      select l.id, l.code, l.clicks, l.blocked, l.source, p.title, p.slug,
             (select v.content->>'subheadline' from page_variants v where v.product_id = p.id and v.status <> 'paused' order by v.label limit 1) as headline,
             (select count(*)::int from orders o where o.affiliate_link_id = l.id and o.status = 'paid') as sales,
             (select coalesce(sum(c.amount_xof), 0)::int from commissions c join orders o on o.id = c.order_id
               where o.affiliate_link_id = l.id and c.beneficiary_id = ${user.id} and c.status <> 'cancelled') as earned
      from affiliate_links l join products p on p.id = l.product_id
      where l.affiliate_id = ${user.id} order by l.created_at desc limit 200`,
    one<{ waiting: number; ready: number; sending: number; paid: number; by_creator: number; referral: number }>`
      select
        coalesce(sum(amount_xof) filter (where status = 'pending' and available_at > now()), 0)::int as waiting,
        coalesce(sum(amount_xof) filter (where status = 'pending' and available_at <= now() and payout_id is null and payer = 'platform'), 0)::int as ready,
        coalesce(sum(amount_xof) filter (where status = 'pending' and payout_id is not null), 0)::int as sending,
        coalesce(sum(amount_xof) filter (where status = 'paid'), 0)::int as paid,
        coalesce(sum(amount_xof) filter (where status = 'pending' and available_at <= now() and payer = 'creator'), 0)::int as by_creator,
        coalesce(sum(amount_xof) filter (where kind = 'referral' and status <> 'cancelled'), 0)::int as referral
      from commissions where beneficiary_id = ${user.id}`,
    q<CatalogRow>`
      select p.id, p.title, p.slug, p.price_xof, p.category, p.affiliate_notes, p.affiliate_private, p.affiliate_invite,
             p.affiliate_bps, p.affiliate_bps_next, p.affiliate_bps_next_at, p.affiliate_ends_at, c.display_name as creator,
             (select count(*)::int from orders o where o.product_id = p.id and o.status = 'paid' and o.paid_at > now() - interval '30 days') as sales_30d
      from products p join profiles c on c.id = p.creator_id
      where p.status = 'published' and p.affiliate_bps is not null and not p.affiliate_private and p.affiliate_ends_at is null
        and p.creator_id <> ${user.id} and (${cat}::text is null or p.category = ${cat})
      order by p.created_at desc limit 200`,
    sp.produit && sp.cle
      ? one<CatalogRow>`
          select p.id, p.title, p.slug, p.price_xof, p.category, p.affiliate_notes, p.affiliate_private, p.affiliate_invite,
                 p.affiliate_bps, p.affiliate_bps_next, p.affiliate_bps_next_at, p.affiliate_ends_at, c.display_name as creator, 0 as sales_30d
          from products p join profiles c on c.id = p.creator_id
          where p.id::text = ${sp.produit} and p.affiliate_invite = ${sp.cle} and p.status = 'published' and p.creator_id <> ${user.id}`
      : Promise.resolve(null),
  ]);

  const mine = new Set(links.map((l) => l.slug));
  const catalog = catalogRaw
    .map((p) => ({ ...p, bps: effectiveAffiliateBps(p, now) }))
    .filter((p): p is typeof p & { bps: number } => p.bps != null)
    .map((p) => ({ ...p, gain: shareOf(p.price_xof, p.bps) }))
    .sort((a, b) => b.sales_30d - a.sales_30d || b.gain - a.gain);
  const inviteBps = invited ? effectiveAffiliateBps(invited, now) : null;
  const owed = profile?.is_platform_owner
    ? await q<{ id: string; amount_xof: number; kind: string; name: string | null; email: string; payout_phone: string | null; reference: string; available_at: string | Date }>`
        select c.id, c.amount_xof, c.kind, a.display_name as name, a.email, a.payout_phone, o.reference, c.available_at
        from commissions c join profiles a on a.id = c.beneficiary_id join orders o on o.id = c.order_id
        where c.payer = 'platform' and c.status = 'pending' order by c.available_at limit 200`
    : [];
  const s = sums ?? { waiting: 0, ready: 0, sending: 0, paid: 0, by_creator: 0, referral: 0 };

  return (
    <>
      <h1>Affiliation</h1>
      <p className="muted">Recommande les produits d'autres créateurs avec ton lien, et touche une part de chaque vente que tu amènes.</p>

      <div className="grid" style={{ marginTop: 16 }}>
        <div className="stat"><span className="muted small">En attente (72 h après la vente)</span><b>{formatXof(s.waiting)}</b></div>
        <div className="stat"><span className="muted small">Prêt à verser</span><b>{formatXof(s.ready + s.by_creator)}</b></div>
        <div className="stat"><span className="muted small">En cours de versement</span><b>{formatXof(s.sending)}</b></div>
        <div className="stat"><span className="muted small">Déjà versé</span><b>{formatXof(s.paid)}</b></div>
      </div>
      {s.referral > 0 && <p className="small muted">Dont {formatXof(s.referral)} grâce aux offres Maketia prises par tes acheteurs.</p>}
      {s.by_creator > 0 && (
        <p className="small muted">{formatXof(s.by_creator)} sont à verser directement par les créateurs dont l'argent ne passe pas par Maketia.</p>
      )}
      {!profile?.payout_phone && (
        <p className="notice">Pour recevoir tes commissions, ajoute ton numéro Mobile Money dans <Link href="/tableau-de-bord/reglages">Réglages</Link>.</p>
      )}

      {invited && inviteBps != null && (
        <section className="card">
          <h2>Invitation : {invited.title}</h2>
          <p>
            {invited.creator ? `${invited.creator} t'invite` : "Le créateur t'invite"} à recommander ce produit. Ta part : {bpsLabel(inviteBps)},
            soit {formatXof(shareOf(invited.price_xof, inviteBps))} par vente.
          </p>
          {invited.affiliate_notes && <p className="small pre">{invited.affiliate_notes}</p>}
          {mine.has(invited.slug) ? (
            <p className="small">Tu as déjà ton lien pour ce produit, plus bas.</p>
          ) : (
            <form action={joinProduct}>
              <input type="hidden" name="product_id" value={invited.id} />
              <input type="hidden" name="cle" value={sp.cle} />
              <button type="submit">Obtenir mon lien</button>
            </form>
          )}
        </section>
      )}

      <section className="card" id="mes-liens">
        <h2>Mes liens</h2>
        {links.filter((l) => l.source === "affiliate").length === 0 ? (
          <p className="muted">Aucun lien pour le moment. Choisis un produit dans le catalogue plus bas.</p>
        ) : (
          <ul className="aff-links">
            {links.filter((l) => l.source === "affiliate").map((l) => {
              const url = `${siteUrl()}/a/${l.code}`;
              return (
                <li key={l.id} className="aff-link">
                  <div className="aff-link-head">
                    <b>{l.title}</b>
                    {l.blocked && <span className="badge warn">mis en pause par le créateur</span>}
                  </div>
                  <code className="break">{url}</code>
                  <p className="small muted">{l.clicks} clics · {l.sales} ventes · {formatXof(l.earned)} gagnés</p>
                  <div className="row">
                    <CopyButton text={url} label="Copier le lien" />
                    <CopyButton text={shareMessage(l.title, l.headline, url)} label="Copier un message à partager" />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="card" id="catalogue">
        <h2>Catalogue</h2>
        <form className="row" method="get">
          <label htmlFor="categorie" className="small">Catégorie</label>
          <select id="categorie" name="categorie" defaultValue={cat ?? ""}>
            <option value="">Toutes</option>
            {CATEGORIES.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
          </select>
          <button type="submit" className="secondary small-btn">Filtrer</button>
        </form>
        {catalog.length === 0 ? (
          <p className="muted">Aucun produit ouvert à l'affiliation{cat ? " dans cette catégorie" : ""} pour le moment.</p>
        ) : (
          <ul className="aff-catalog">
            {catalog.map((p) => (
              <li key={p.id} className="aff-item">
                <div>
                  <b>{p.title}</b>
                  <p className="small muted">
                    {p.creator ? `${p.creator} · ` : ""}{categoryLabel(p.category)} · {formatXof(p.price_xof)}
                    {p.sales_30d > 0 ? ` · ${p.sales_30d} ventes en 30 jours` : ""}
                  </p>
                  {p.affiliate_notes && (
                    <details className="small"><summary>Consignes du créateur</summary><p className="pre">{p.affiliate_notes}</p></details>
                  )}
                </div>
                <div className="aff-gain">
                  <b>{formatXof(p.gain)}</b>
                  <span className="small muted">par vente ({bpsLabel(p.bps)})</span>
                  {mine.has(p.slug) ? (
                    <a className="button secondary small-btn" href="#mes-liens">Mon lien</a>
                  ) : (
                    <form action={joinProduct}>
                      <input type="hidden" name="product_id" value={p.id} />
                      <button type="submit" className="small-btn">Obtenir mon lien</button>
                    </form>
                  )}
                  <a className="small" href={`/p/${p.slug}`} target="_blank" rel="noreferrer">Voir la page</a>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {profile?.is_platform_owner && (
        <section className="card">
          <h2>Commissions à verser par Maketia</h2>
          <p className="small muted">
            Tant que les versements automatiques sont fermés, verse-les depuis le compte de Maketia puis marque-les comme versées.
          </p>
          {owed.length === 0 ? (
            <p className="muted">Rien à verser.</p>
          ) : (
            <ul className="plain-list">
              {owed.map((c) => (
                <li key={c.id} className="row">
                  <span>
                    <b>{formatXof(c.amount_xof)}</b> à {c.name || c.email}{c.payout_phone ? ` (${c.payout_phone})` : " (pas de numéro)"} ·{" "}
                    {c.kind === "referral" ? "offre Maketia" : "affiliation"} · vente {c.reference}
                    {new Date(c.available_at) > now ? ` · versable le ${new Date(c.available_at).toLocaleDateString("fr-FR")}` : ""}
                  </span>
                  <form action={markCommissionPaid}>
                    <input type="hidden" name="commission_id" value={c.id} />
                    <button type="submit" className="secondary small-btn">Marquer versée</button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </>
  );
}
