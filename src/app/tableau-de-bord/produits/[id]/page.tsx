import Link from "next/link";
import { notFound } from "next/navigation";
import { currentUser } from "@/lib/auth/index.ts";
import { one, q } from "@/lib/db/index.ts";
import { productMetrics } from "@/lib/services/metrics.ts";
import { formatXof } from "@/lib/core/money.ts";
import { pct } from "@/lib/core/analytics.ts";
import { ANGLES, ANGLE_LIST, type Angle, type SalesPageContent } from "@/lib/core/salespage.ts";
import { defaultDesign, parseDesign } from "@/lib/core/design.ts";
import { PageRenderer } from "@/components/page/PageRenderer.tsx";
import { OffersPanel } from "./OffersPanel.tsx";
import { siteUrl } from "@/lib/env.ts";
import {
  addLesson,
  addModule,
  deleteFile,
  deleteSubtitles,
  generateVariants,
  removeSample,
  setBundleItems,
  setAiHelpers,
  setModuleUnlock,
  setReviewStatus,
  setProductStatus,
  setVariantStatus,
  updateProduct,
  uploadSubtitles,
} from "../../actions.ts";
import { SUBTITLE_LANGS, langName } from "@/lib/core/subtitles.ts";
import { FileUploader } from "./FileUploader.tsx";
import { storageDriver } from "@/lib/storage.ts";
import { LessonUploader } from "./LessonUploader.tsx";
import { pageExtras } from "@/lib/services/page-extras.ts";
import { humanSize } from "@/lib/core/reviews.ts";
import { AffiliationPanel, OfferSettingsPanel } from "./AffiliationPanel.tsx";
import { effectiveAffiliateBps } from "@/lib/core/affiliation.ts";
import { maketiaReferralBps } from "@/lib/services/affiliation.ts";
import { markCommissionPaid, setAffiliateBlocked, setMaketiaOffer, setPartnerRate } from "../../affiliation-actions.ts";
import { endPromo } from "../../promo-actions.ts";
import { PromoForm } from "./PromoForm.tsx";
import { MadeToOrderPanel, type JobRow } from "./MadeToOrderPanel.tsx";
import { aiAllowance } from "@/lib/services/ai.ts";
import { loadFacts } from "@/lib/services/facts.ts";
import { waLink } from "@/lib/core/whatsapp.ts";
import { FaWhatsapp } from "react-icons/fa6";
import { SellingPanel, type AutomationRow, type CampaignRow, type RecentSale, type SellingProduct } from "./SellingPanel.tsx";
import { parseCheckoutFields } from "@/lib/core/selling.ts";
import { parseCreation, parsePersonalization } from "@/lib/core/made-to-order.ts";
import { countNameFields } from "@/lib/core/personalize.ts";
import { readStoredBytes } from "@/lib/storage.ts";

export default async function ProductPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ pages?: string }> }) {
  const sp = await searchParams;
  const { id } = await params;
  const user = await currentUser();
  if (!user) return notFound();
  const product = await one<{
    id: string;
    title: string;
    slug: string;
    type: "file" | "course";
    status: string;
    price_xof: number;
    brief: Record<string, unknown>;
    bump_title: string | null;
    bump_description: string | null;
    bump_price_xof: number | null;
    upsell_title: string | null;
    upsell_description: string | null;
    upsell_price_xof: number | null;
    upsell_product_id: string | null;
    offer_pain: string | null;
    coaching_offer_url: string | null;
    autopilot: boolean;
    download_ttl_hours: number;
    download_max: number;
    sample_path: string | null;
    sample_filename: string | null;
    sample_size: string | number | null;
    category: string | null;
    affiliate_bps: number | null;
    affiliate_bps_next: number | null;
    affiliate_bps_next_at: string | Date | null;
    affiliate_ends_at: string | Date | null;
    affiliate_private: boolean;
    affiliate_invite: string | null;
    affiliate_notes: string | null;
    maketia_offer: boolean;
    accepts_maketia_offer: boolean;
    exit_offer: string;
    exit_product_id: string | null;
    pdf_watermark: boolean;
    personalization: unknown;
    creation: unknown;
    creation_key_enc: string | null;
    sale_price_xof: number | null;
    sale_ends_at: string | Date | null;
    sale_renew_days: number | null;
    banner: SellingProduct["banner"];
    sales_limit: number | null;
    sales_count_display: string;
    unlisted: boolean;
    after_purchase: string | null;
    checkout_fields: unknown;
    ai_seller: boolean;
    tutor: boolean;
  }>`select * from products where id = ${id} and creator_id = ${user.id}`;
  if (!product) return notFound();
  const [campaigns, automations, recentSales, soldRow] = await Promise.all([
    q<CampaignRow>`
      select c.id, c.name, c.code,
             (select count(*)::int from events e where e.product_id = c.product_id and e.type = 'view' and e.source = c.code) as visits,
             (select count(*)::int from orders o where o.product_id = c.product_id and o.status = 'paid' and o.source = c.code) as sales,
             (select coalesce(sum(o.amount_xof), 0)::int from orders o where o.product_id = c.product_id and o.status = 'paid' and o.source = c.code) as revenue
      from campaigns c where c.product_id = ${id} order by c.created_at desc limit 30`,
    q<AutomationRow>`
      select a.id, a.trigger, a.delay_hours, a.subject, a.body, a.active,
             (select count(*)::int from automation_sends s where s.automation_id = a.id) as sent
      from automations a where a.product_id = ${id} order by a.created_at`,
    q<RecentSale>`
      select reference, buyer_email, amount_xof, paid_at, answers, source from orders
      where product_id = ${id} and status = 'paid' order by paid_at desc limit 15`,
    one<{ n: number }>`select count(*)::int as n from orders where product_id = ${id} and status = 'paid' and kind = 'main'`,
  ]);
  const personalization = parsePersonalization(product.personalization);
  const creation = parseCreation(product.creation);
  const creationJobs = await q<JobRow>`
    select j.id, j.status, j.step, j.error, o.reference, o.buyer_email, j.created_at
    from creation_jobs j join orders o on o.id = j.order_id where j.product_id = ${id}
    order by (j.status = 'failed') desc, j.created_at desc limit 20`;

  const otherProducts = await q<{ id: string; title: string; price_xof: number; status: string }>`
    select id, title, price_xof, status from products where creator_id = ${user.id} and id <> ${id} order by created_at desc limit 50`;
  const me = await one<{ commission_bps: number; is_platform_owner: boolean }>`select commission_bps, is_platform_owner from profiles where id = ${user.id}`;
  const bundle = await q<{ item_id: string }>`select item_id from bundle_items where bundle_id = ${id}`;
  const inBundle = new Set(bundle.map((b) => b.item_id));
  const promos = await q<{ id: string; code: string; percent: number; uses: number; max_uses: number | null; expires_at: string | Date | null }>`
    select id, code, percent, uses, max_uses, expires_at from discounts where product_id = ${id} and kind = 'promo' order by created_at desc limit 50`;
  const [affiliates, owed] = await Promise.all([
    q<{ id: string; code: string; clicks: number; blocked: boolean; bps_override: number | null; name: string | null; email: string; sales: number; earned: number }>`
      select l.id, l.code, l.clicks, l.blocked, l.bps_override, a.display_name as name, a.email,
             (select count(*)::int from orders o where o.affiliate_link_id = l.id and o.status = 'paid') as sales,
             (select coalesce(sum(c.amount_xof), 0)::int from commissions c join orders o on o.id = c.order_id
               where o.affiliate_link_id = l.id and c.kind = 'affiliate' and c.status <> 'cancelled') as earned
      from affiliate_links l join profiles a on a.id = l.affiliate_id
      where l.product_id = ${id} and l.source = 'affiliate' order by earned desc, l.created_at limit 100`,
    q<{ id: string; amount_xof: number; created_at: string | Date; reference: string; name: string | null; email: string; payout_phone: string | null }>`
      select c.id, c.amount_xof, c.created_at, o.reference, a.display_name as name, a.email, a.payout_phone
      from commissions c join orders o on o.id = c.order_id join profiles a on a.id = c.beneficiary_id
      where o.product_id = ${id} and o.creator_id = ${user.id} and c.payer = 'creator' and c.status = 'pending'
      order by c.created_at limit 100`,
  ]);

  const ai = await aiAllowance(user.id).catch(() => null);
  const facts = await loadFacts(id).catch(() => null);
  const [files, modules, lessons, variants, metrics, extras, reviews] = await Promise.all([
    q<{ id: string; filename: string; size_bytes: string | number | null; is_bump: boolean }>`
      select id, filename, size_bytes, is_bump from product_files where product_id = ${id} order by created_at`,
    q<{ id: string; title: string; position: number; unlock_after_days: number }>`
      select id, title, position, unlock_after_days from course_modules where product_id = ${id} order by position`,
    q<{ id: string; module_id: string; title: string; position: number; video_status: string }>`
      select id, module_id, title, position, video_status from lessons where product_id = ${id} order by position`,
    q<{ id: string; label: string; angle: string; status: string; weight: number; content: unknown; design: unknown; custom_html: string | null; created_by: string }>`
      select id, label, angle, status, weight, content, design, custom_html, created_by from page_variants where product_id = ${id} order by label`,
    productMetrics(id),
    pageExtras(id),
    q<{ id: string; rating: number; body: string; display_name: string; status: string; created_at: unknown; order_status: string }>`
      select r.id, r.rating, r.body, r.display_name, r.status, r.created_at, o.status as order_status
      from reviews r join orders o on o.id = r.order_id
      where r.product_id = ${id} order by r.created_at desc limit 100`,
  ]);
  const subtitles = product.type === "course"
    ? await q<{ lesson_id: string; language_code: string; status: string }>`
        select s.lesson_id, s.language_code, s.status from lesson_subtitles s join lessons l on l.id = s.lesson_id
        where l.product_id = ${id} order by s.created_at`
    : [];
  const brief = product.brief as { audience?: string; problem?: string; result?: string; bonus?: string | null };
  const url = `${siteUrl()}/p/${product.slug}`;
  const o = metrics.overall;

  return (
    <>
      <p className="small"><Link href="/tableau-de-bord/produits">← Produits</Link></p>
      <h1>{product.title}</h1>
      <div className="row">
        <span className={`badge ${product.status === "published" ? "ok" : ""}`}>{product.status === "published" ? "en ligne" : "brouillon"}</span>
        {product.status === "published" && <a href={url} target="_blank" rel="noreferrer">{url}</a>}
        {product.status === "published" && (
          <a className="button secondary wa-btn" href={waLink(`${product.title} : ${url}`)} target="_blank" rel="noreferrer"><FaWhatsapp aria-hidden /> Partager sur WhatsApp</a>
        )}
        <form action={setProductStatus}>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="status" value={product.status === "published" ? "draft" : "published"} />
          <button type="submit" className={product.status === "published" ? "secondary" : ""}>
            {product.status === "published" ? "Retirer de la vente" : "Publier"}
          </button>
        </form>
      </div>

      <nav className="ds-chips ds-jump" aria-label="Aller à">
        <a href="#pages">Page de vente</a>
        <a href="#contenu">{product.type === "file" ? "Fichiers" : "Formation"}</a>
        <a href="#vendre-plus">Vendre plus</a>
        <a href="#codes-promo">Codes promo</a>
        <a href="#offres">Offres en plus</a>
        <a href="#assistant">Assistant IA</a>
        <a href="#affiliation">Affiliation</a>
        <a href="#avis">Avis</a>
        <a href="#reglages-produit">Réglages</a>
      </nav>

      <div className="grid" style={{ marginTop: 16 }}>
        <div className="stat"><span className="muted small">Visiteurs (30 j)</span><b>{o.visitors}</b></div>
        <div className="stat"><span className="muted small">Ventes</span><b>{o.paid}</b></div>
        <div className="stat"><span className="muted small">Conversion</span><b>{pct(o.conversionRate)}</b></div>
        <div className="stat"><span className="muted small">Abandon au paiement</span><b>{pct(o.checkoutAbandonRate, 0)}</b></div>
        <div className="stat"><span className="muted small">Panier moyen</span><b>{formatXof(o.aov)}</b></div>
      </div>

      <section className="card" id="pages">
        <h2>Pages de vente</h2>
        {ai && ai.limit !== null && <p className="small muted">IA de Maketia : {ai.used} action{ai.used > 1 ? "s" : ""} sur {ai.limit} ce mois-ci.</p>}
        {sp.pages === "ok" && variants.length > 0 && (
          <p className="notice">Tes {variants.length} premières pages sont écrites et en test à parts égales. Ouvre-les pour les relire.</p>
        )}
        {sp.pages === "erreur" && (
          <p className="error">L'IA n'a pas pu écrire tes pages cette fois. Choisis tes angles ci-dessous et relance l'écriture.</p>
        )}
        <p className="small muted">
          Choisis de une à six pages. Chaque angle touche une émotion différente et reçoit son propre modèle visuel. Un seul lien répartit
          les visiteurs entre les pages, et une personne qui revient retrouve la même.
        </p>
        <form action={generateVariants}>
          <input type="hidden" name="product_id" value={id} />
          <div className="angle-picks">
            {ANGLE_LIST.map((a) => (
              <label key={a} className="angle-pick">
                <input type="checkbox" name={`angle_${a}`} defaultChecked={a === "pain" || a === "gain" || a === "demo"} />
                <span><b>{ANGLES[a].label}</b><small>{ANGLES[a].emotion}</small></span>
              </label>
            ))}
          </div>
          <button type="submit">{variants.length ? "Régénérer les pages" : "Écrire mes pages avec l'IA"}</button>
        </form>

        {variants.length > 0 && (
          <div style={{ overflowX: "auto", marginTop: 20 }}>
            <table className="mq-table">
              <thead>
                <tr><th>Page</th><th>État</th><th>Visiteurs</th><th>Ventes</th><th>Conversion</th><th>Revenu</th><th>Revenu par visiteur</th></tr>
              </thead>
              <tbody>
                {variants.map((v) => {
                  const s = metrics.byVariant.get(v.id);
                  return (
                    <tr key={v.id}>
                      <td>{v.label} · {ANGLES[v.angle as Angle]?.label ?? v.angle}</td>
                      <td>{v.status === "winner" ? "gagnante" : v.status === "active" ? `en test ${v.weight} %` : "en pause"}</td>
                      <td>{s?.visitors ?? 0}</td>
                      <td>{s?.paid ?? 0}</td>
                      <td>{s ? pct(s.conversionRate) : "—"}</td>
                      <td>{formatXof(s?.revenue ?? 0)}</td>
                      <td>{s && s.visitors ? formatXof(Math.round(s.revenue / s.visitors)) : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {variants.length > 0 && (
          <div className="phone-row" style={{ marginTop: 20 }}>
            {variants.map((v) => {
              const angle = v.angle as Angle;
              const design = v.design ? parseDesign(v.design, angle) : defaultDesign(angle);
              return (
                <div className="phone-col" key={v.id} style={{ opacity: v.status === "paused" ? 0.55 : 1 }}>
                  <div className="phone-cap">
                    <b>{v.label} · {ANGLES[angle]?.label ?? v.angle}{v.created_by === "ia" ? " · par ton IA" : ""}{v.custom_html ? " · code sur mesure" : ""}</b>
                    <span>{v.status === "winner" ? "gagnante" : v.status === "active" ? `en test ${v.weight} %` : "en pause"}</span>
                  </div>
                  <div className="phone">
                    <div className="phone-screen">
                      <div className="phone-notch"><span /></div>
                      <PageRenderer content={v.content as SalesPageContent} design={design} product={{ title: product.title, type: product.type, priceXof: product.price_xof, ...extras }} codeHtml={v.custom_html} />
                    </div>
                  </div>
                  <div className="row">
                    <Link className="button" href={`/tableau-de-bord/produits/${id}/pages/${v.id}`}>Modifier</Link>
                    <a className="button secondary" href={`/p/${product.slug}?variante=${v.label}`} target="_blank" rel="noreferrer">Voir</a>
                  </div>
                  <div className="row">
                    {(["winner", "active", "paused"] as const).filter((st) => st !== v.status).map((st) => (
                      <form action={setVariantStatus} key={st}>
                        <input type="hidden" name="id" value={v.id} />
                        <input type="hidden" name="product_id" value={id} />
                        <input type="hidden" name="status" value={st} />
                        <button type="submit" className="secondary">{st === "winner" ? "Garder seule" : st === "active" ? "Mettre en test" : "Mettre en pause"}</button>
                      </form>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <SellingPanel
        p={{
          id,
          slugUrl: `${siteUrl()}/p/${product.slug}`,
          price_xof: product.price_xof,
          sale_price_xof: product.sale_price_xof,
          sale_ends_at: product.sale_ends_at,
          sale_renew_days: product.sale_renew_days,
          banner: product.banner,
          sales_limit: product.sales_limit,
          sales_count_display: product.sales_count_display,
          unlisted: product.unlisted,
          after_purchase: product.after_purchase,
          fields: parseCheckoutFields(product.checkout_fields),
          sold: soldRow?.n ?? 0,
        }}
        campaigns={campaigns}
        automations={automations}
        sales={recentSales}
      />

      <section className="card" id="assistant">
        <h2>Assistant IA</h2>
        <form action={setAiHelpers}>
          <input type="hidden" name="id" value={id} />
          <label className="check"><input type="checkbox" name="ai_seller" defaultChecked={product.ai_seller} /> Assistant sur la page de vente</label>
          <p className="small muted">Il répond aux questions des visiteurs à partir de ta fiche et de ta page, se présente comme une IA, et propose de t'écrire sur WhatsApp quand il ne sait pas. Chaque réponse compte comme une action IA du mois.</p>
          {product.type === "course" && (
            <>
              <label className="check"><input type="checkbox" name="tutor" defaultChecked={product.tutor} disabled={!product.creation_key_enc} /> Tuteur pour tes élèves</label>
              <p className="small muted">
                Il répond aux élèves à partir des titres, résumés et sous-titres de tes leçons, jamais à partir des vidéos elles-mêmes.
                {product.creation_key_enc ? " Il utilise ta clé Gemini : le coût est pour toi." : " Il utilise ta propre clé Gemini : enregistre-la d'abord dans la partie « Sur mesure »."}
              </p>
            </>
          )}
          <button type="submit">Enregistrer</button>
        </form>
        {facts && (
          <details style={{ marginTop: 12 }}>
            <summary>Ce que l'assistant et les IA peuvent dire de ce produit</summary>
            <p className="small muted">Tiré de ta fiche et de ta page principale. Pour changer une réponse, change ta page ou ta FAQ.</p>
            <pre className="facts">{facts}</pre>
          </details>
        )}
      </section>

      <section className="card" id="offres">
        <h2>Offres complémentaires</h2>
        <p className="small muted">
          L'IA part de ce qui reste difficile pour l'acheteur une fois le produit en main et propose un ajout au paiement et une offre
          après le paiement. Rien n'est mis en ligne avant que tu valides.
        </p>
        <OffersPanel
          productId={id}
          productPrice={product.price_xof}
          current={{
            remainingPain: product.offer_pain,
            bump: product.bump_title && product.bump_price_xof != null ? { title: product.bump_title, pitch: product.bump_description ?? "", priceXof: product.bump_price_xof } : null,
            upsell: product.upsell_title && product.upsell_price_xof != null ? { title: product.upsell_title, pitch: product.upsell_description ?? "", priceXof: product.upsell_price_xof } : null,
            upsellProductId: product.upsell_product_id,
          }}
          otherProducts={otherProducts}
        />
      </section>

      <section className="card" id="pack">
        <h2>Pack de produits</h2>
        <p className="small muted">
          Coche tes autres produits pour que l'achat de celui-ci les donne aussi. L'acheteur les retrouve sur sa page de remerciement et dans
          Mes achats.
        </p>
        {otherProducts.length === 0 ? (
          <p className="muted small">Crée d'autres produits pour pouvoir les mettre dans un pack.</p>
        ) : (
          <form action={setBundleItems}>
            <input type="hidden" name="product_id" value={id} />
            <ul className="plain-list">
              {otherProducts.map((p) => (
                <li key={p.id}>
                  <label className="row" style={{ fontWeight: 400, margin: 0 }}>
                    <input type="checkbox" name="items" value={p.id} defaultChecked={inBundle.has(p.id)} /> {p.title}
                    <span className="small muted">{formatXof(p.price_xof)}{p.status !== "published" ? " · brouillon" : ""}</span>
                  </label>
                </li>
              ))}
            </ul>
            {inBundle.size > 0 && (
              <p className="small">
                Les produits inclus valent {formatXof(otherProducts.filter((p) => inBundle.has(p.id)).reduce((s, p) => s + p.price_xof, 0))} à eux
                seuls. Le pack se vend au prix de ce produit : {formatXof(product.price_xof)}.
              </p>
            )}
            <button type="submit" className="secondary">Enregistrer le pack</button>
          </form>
        )}
      </section>

      <section className="card" id="codes-promo">
        <h2>Codes promo</h2>
        <p className="small muted">
          L'acheteur saisit le code au paiement, ou ouvre ta page avec <code>?code=TONCODE</code> à la fin du lien : la réduction s'affiche avant de payer.
        </p>
        {promos.length > 0 && (
          <div className="table-scroll">
            <table>
              <thead><tr><th>Code</th><th>Réduction</th><th>Utilisé</th><th>Fin</th><th></th></tr></thead>
              <tbody>
                {promos.map((c) => {
                  const ended = !!c.expires_at && new Date(c.expires_at) <= new Date();
                  const full = c.max_uses != null && c.uses >= c.max_uses;
                  return (
                    <tr key={c.id}>
                      <td><b>{c.code}</b></td>
                      <td>−{c.percent} %</td>
                      <td>{c.uses}{c.max_uses != null ? ` / ${c.max_uses}` : ""}</td>
                      <td>{ended ? <span className="badge">terminé</span> : full ? <span className="badge">épuisé</span> : c.expires_at ? new Date(c.expires_at).toLocaleDateString("fr-FR") : "aucune"}</td>
                      <td>
                        {!ended && (
                          <form action={endPromo}>
                            <input type="hidden" name="product_id" value={id} />
                            <input type="hidden" name="id" value={c.id} />
                            <button type="submit" className="link small">Arrêter</button>
                          </form>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <PromoForm productId={id} />
      </section>

      <section className="card" id="affiliation">
        <h2>Affiliation</h2>
        <p className="small muted">
          D'autres personnes recommandent ton produit avec leur lien et touchent une part de chaque vente qu'elles amènent.
          Le dernier lien cliqué compte pendant 30 jours.
        </p>
        <AffiliationPanel
          productId={id}
          priceXof={product.price_xof}
          platformBps={me?.commission_bps ?? 1000}
          category={product.category}
          bps={product.affiliate_bps}
          nextBps={product.affiliate_bps_next}
          nextAt={product.affiliate_bps_next_at ? new Date(product.affiliate_bps_next_at).toISOString() : null}
          endsAt={product.affiliate_ends_at ? new Date(product.affiliate_ends_at).toISOString() : null}
          isPrivate={product.affiliate_private}
          inviteUrl={product.affiliate_invite ? `${siteUrl()}/tableau-de-bord/affiliation?produit=${id}&cle=${product.affiliate_invite}` : null}
          notes={product.affiliate_notes}
        />
        {affiliates.length > 0 && (
          <>
            <h3>Tes affiliés</h3>
            <div className="table-scroll">
              <table>
                <thead><tr><th>Affilié</th><th>Clics</th><th>Ventes</th><th>Commissions</th><th>Part</th><th></th></tr></thead>
                <tbody>
                  {affiliates.map((a) => (
                    <tr key={a.id}>
                      <td>{a.name || a.email}{a.blocked && <span className="badge warn"> bloqué</span>}</td>
                      <td>{a.clicks}</td>
                      <td>{a.sales}</td>
                      <td>{formatXof(a.earned)}</td>
                      <td>
                        <form action={setPartnerRate} className="row" style={{ gap: 6 }}>
                          <input type="hidden" name="link_id" value={a.id} />
                          <input name="percent" inputMode="decimal" style={{ width: 70 }} aria-label="Part personnelle en %"
                            defaultValue={a.bps_override != null ? a.bps_override / 100 : ""}
                            placeholder={(() => { const b = effectiveAffiliateBps(product); return b != null ? String(b / 100) : ""; })()} />
                          <button type="submit" className="secondary small-btn">OK</button>
                        </form>
                      </td>
                      <td>
                        <form action={setAffiliateBlocked}>
                          <input type="hidden" name="link_id" value={a.id} />
                          <input type="hidden" name="blocked" value={a.blocked ? "0" : "1"} />
                          <button type="submit" className="link small">{a.blocked ? "Débloquer" : "Bloquer"}</button>
                        </form>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="small muted">Une part personnelle remplace la part du produit pour cet affilié seulement. Laisse vide pour revenir à la part du produit.</p>
          </>
        )}
        {owed.length > 0 && (
          <>
            <h3>Commissions à verser à tes affiliés</h3>
            <p className="small muted">
              Ces ventes ont été encaissées sur ton compte : c'est toi qui verses la part de l'affilié, puis tu la marques comme versée.
            </p>
            <ul className="plain-list">
              {owed.map((c) => (
                <li key={c.id} className="row">
                  <span><b>{formatXof(c.amount_xof)}</b> à {c.name || c.email}{c.payout_phone ? ` (${c.payout_phone})` : ""} · vente {c.reference}</span>
                  <form action={markCommissionPaid}>
                    <input type="hidden" name="commission_id" value={c.id} />
                    <button type="submit" className="secondary small-btn">Marquer versée</button>
                  </form>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section className="card" id="offres-maketia">
        <h2>Offre Maketia et offre de départ</h2>
        {me?.is_platform_owner ? (
          <>
            <p className="small muted">Ce produit appartient à Maketia. Tu peux le proposer aux acheteurs des autres créateurs.</p>
            <p>{product.maketia_offer ? <span className="badge ok">proposé aux autres créateurs</span> : <span className="badge">pas proposé</span>}</p>
            <form action={setMaketiaOffer}>
              <input type="hidden" name="product_id" value={id} />
              <input type="hidden" name="on" value={product.maketia_offer ? "0" : "1"} />
              <button type="submit" className="secondary">{product.maketia_offer ? "Ne plus le proposer" : "Le proposer comme offre Maketia"}</button>
            </form>
            {!product.category && <p className="small error">Choisis sa catégorie dans le bloc Affiliation : sans elle, il n'est jamais proposé.</p>}
          </>
        ) : (
          <OfferSettingsPanel
            productId={id}
            category={product.category}
            acceptsMaketiaOffer={product.accepts_maketia_offer}
            sharePercent={maketiaReferralBps() / 100}
            exitOffer={product.exit_offer}
            exitProductId={product.exit_product_id}
            cheaperProducts={otherProducts.filter((p) => p.status === "published" && p.price_xof < product.price_xof)}
          />
        )}
      </section>

      {product.type === "file" ? (
        <section className="card" id="contenu">
          <h2>Fichiers livrés</h2>
          <ul>
            {files.filter((f) => !f.is_bump).map((f) => (
              <li key={f.id} className="row">
                {f.filename} <span className="small muted">{f.size_bytes ? `${Math.round(Number(f.size_bytes) / 1024)} Ko` : ""}</span>
                <form action={deleteFile}><input type="hidden" name="id" value={f.id} /><button className="secondary" type="submit">Retirer</button></form>
              </li>
            ))}
          </ul>
          <FileUploader productId={id} userId={user.id} driver={storageDriver()} />
        </section>
      ) : (
        <section className="card" id="contenu">
          <h2>Formation</h2>
          {modules.map((m) => (
            <div key={m.id} style={{ marginBottom: 16 }}>
              <h3>{m.title}</h3>
              <form action={setModuleUnlock} className="row small" style={{ gap: 6 }}>
                <input type="hidden" name="product_id" value={id} />
                <input type="hidden" name="module_id" value={m.id} />
                <label htmlFor={`unlock-${m.id}`} style={{ margin: 0 }}>S'ouvre</label>
                <input id={`unlock-${m.id}`} name="days" inputMode="numeric" defaultValue={m.unlock_after_days} style={{ width: 70 }} />
                <span>jours après l'achat (0 = tout de suite)</span>
                <button type="submit" className="secondary small-btn">OK</button>
              </form>
              <ol>
                {lessons.filter((l) => l.module_id === m.id).map((l) => (
                  <li key={l.id}>
                    {l.title}{" "}
                    <span className={`badge ${l.video_status === "ready" ? "ok" : l.video_status === "errored" ? "warn" : ""}`}>
                      {l.video_status === "ready" ? "vidéo prête" : l.video_status === "processing" ? "en traitement" : l.video_status === "errored" ? "erreur vidéo" : "pas de vidéo"}
                    </span>{" "}
                    {l.video_status !== "ready" && <LessonUploader lessonId={l.id} />}
                    {l.video_status === "ready" && (
                      <details className="subs">
                        <summary className="small">
                          Sous-titres
                          {subtitles.filter((t) => t.lesson_id === l.id).length > 0 &&
                            ` : ${subtitles.filter((t) => t.lesson_id === l.id).map((t) => langName(t.language_code) ?? t.language_code).join(", ")}`}
                        </summary>
                        <ul className="small">
                          {subtitles.filter((t) => t.lesson_id === l.id).map((t) => (
                            <li key={t.language_code} className="row">
                              {langName(t.language_code) ?? t.language_code}{" "}
                              <span className={`badge ${t.status === "ready" ? "ok" : t.status === "errored" ? "warn" : ""}`}>
                                {t.status === "ready" ? "affichés" : t.status === "errored" ? "fichier refusé" : "en préparation"}
                              </span>
                              <form action={deleteSubtitles}>
                                <input type="hidden" name="product_id" value={id} />
                                <input type="hidden" name="lesson_id" value={l.id} />
                                <input type="hidden" name="langue" value={t.language_code} />
                                <button className="secondary" type="submit">Retirer</button>
                              </form>
                            </li>
                          ))}
                        </ul>
                        <form action={uploadSubtitles} className="row">
                          <input type="hidden" name="product_id" value={id} />
                          <input type="hidden" name="lesson_id" value={l.id} />
                          <select name="langue" defaultValue="fr" aria-label="Langue des sous-titres">
                            {SUBTITLE_LANGS.map((g) => <option key={g.code} value={g.code}>{g.name}</option>)}
                          </select>
                          <input type="file" name="fichier" accept=".srt,.vtt,text/vtt" required aria-label="Fichier de sous-titres" />
                          <button type="submit" className="secondary">Ajouter</button>
                        </form>
                        <p className="small muted">Fichier .srt ou .vtt, 1 Mo au plus. Les élèves choisissent la langue dans le lecteur.</p>
                      </details>
                    )}
                  </li>
                ))}
              </ol>
              <form action={addLesson} className="row">
                <input type="hidden" name="product_id" value={id} />
                <input type="hidden" name="module_id" value={m.id} />
                <input name="title" placeholder="Titre de la nouvelle leçon" required style={{ flex: 1 }} />
                <button type="submit" className="secondary">Ajouter la leçon</button>
              </form>
            </div>
          ))}
          <form action={addModule} className="row">
            <input type="hidden" name="product_id" value={id} />
            <input name="title" placeholder="Titre du nouveau module" required style={{ flex: 1 }} />
            <button type="submit" className="secondary">Ajouter le module</button>
          </form>
        </section>
      )}

      {product.type === "file" && (
        <MadeToOrderPanel
          productId={id}
          personalization={personalization}
          creation={creation}
          hasKey={!!product.creation_key_enc}
          nameFields={personalization ? await nameFieldsIn(id) : null}
          jobs={creationJobs}
        />
      )}

      <section className="card" id="extrait">
        <h2>Extrait gratuit</h2>
        <p className="small muted">
          Un petit morceau de ton produit (quelques pages, une courte vidéo) que tout visiteur peut télécharger avant d'acheter. Il apparaît
          sur ta page dans le bloc « Extrait gratuit ». Les fichiers vendus ne sont jamais montrés.
        </p>
        {product.sample_path ? (
          <div className="row">
            <span>{product.sample_filename}</span>
            <span className="small muted">{humanSize(Number(product.sample_size ?? 0))}</span>
            {product.status === "published" && <a href={`/api/extrait/${product.slug}`} target="_blank" rel="noreferrer">Tester le lien</a>}
            <form action={removeSample}><input type="hidden" name="product_id" value={id} /><button className="secondary" type="submit">Retirer</button></form>
          </div>
        ) : (
          <p className="small">Aucun extrait pour l'instant.</p>
        )}
        <FileUploader productId={id} userId={user.id} sample driver={storageDriver()} />
        <p className="small muted">50 Mo au maximum. Envoyer un nouveau fichier remplace l'ancien.</p>
      </section>

      <section className="card" id="avis">
        <h2>Avis d'acheteurs vérifiés</h2>
        <p className="small muted">
          Seules les personnes qui ont payé ce produit peuvent laisser un avis, depuis leur espace « Mes achats ». Tu ne peux pas écrire ni
          modifier un avis ; tu peux en masquer un, par exemple s'il est injurieux. Un avis d'une commande remboursée disparaît de la page.
        </p>
        {reviews.length === 0 ? (
          <p className="small">Pas encore d'avis.</p>
        ) : (
          <ul className="review-admin">
            {reviews.map((r) => (
              <li key={r.id} className="row" style={{ alignItems: "flex-start", opacity: r.status === "hidden" || r.order_status !== "paid" ? 0.55 : 1 }}>
                <div style={{ flex: 1 }}>
                  <b>{"★".repeat(Number(r.rating))}{"☆".repeat(5 - Number(r.rating))}</b> {r.display_name}
                  {r.status === "hidden" && <span className="small muted"> · masqué</span>}
                  {r.order_status !== "paid" && <span className="small muted"> · commande remboursée</span>}
                  <p className="small" style={{ margin: "4px 0 0", whiteSpace: "pre-line" }}>{r.body}</p>
                </div>
                {r.order_status === "paid" && (
                  <form action={setReviewStatus}>
                    <input type="hidden" name="product_id" value={id} />
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="status" value={r.status === "hidden" ? "published" : "hidden"} />
                    <button className="secondary" type="submit">{r.status === "hidden" ? "Remettre" : "Masquer"}</button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card" id="reglages-produit">
        <h2>Réglages du produit</h2>
        <form action={updateProduct}>
          <input type="hidden" name="id" value={id} />
          <label>Titre</label>
          <input name="title" defaultValue={product.title} required />
          <label>Prix en FCFA</label>
          <input name="price" defaultValue={product.price_xof} required inputMode="numeric" />
          <label>Pour qui</label>
          <textarea name="audience" defaultValue={brief.audience ?? ""} required />
          <label>Problème réglé</label>
          <textarea name="problem" defaultValue={brief.problem ?? ""} required />
          <label>Résultat obtenu</label>
          <textarea name="result" defaultValue={brief.result ?? ""} required />
          <label>Bonus</label>
          <textarea name="bonus" defaultValue={brief.bonus ?? ""} />
          <h3>Offre complémentaire (order bump)</h3>
          <p className="small muted">Proposée au moment du paiement, avec une case à cocher.</p>
          <label>Titre de l'offre</label>
          <input name="bump_title" defaultValue={product.bump_title ?? ""} />
          <label>Description</label>
          <input name="bump_description" defaultValue={product.bump_description ?? ""} />
          <label>Prix en FCFA</label>
          <input name="bump_price" defaultValue={product.bump_price_xof ?? ""} inputMode="numeric" />
          {product.type === "course" && (
            <>
              <label>Lien de ton offre de coaching (facultatif, https://…)</label>
              <input name="coaching_offer_url" defaultValue={product.coaching_offer_url ?? ""} />
            </>
          )}
          <h3>Livraison</h3>
          <label>Durée de validité d'un lien de téléchargement (heures)</label>
          <input name="download_ttl_hours" defaultValue={product.download_ttl_hours} inputMode="numeric" />
          <label>Téléchargements maximum par fichier et par achat</label>
          <input name="download_max" defaultValue={product.download_max} inputMode="numeric" />
          <label className="row" style={{ fontWeight: 400 }}>
            <input type="checkbox" name="pdf_watermark" defaultChecked={product.pdf_watermark} /> Écrire le nom et l'e-mail de l'acheteur en bas de
            chaque page des PDF téléchargés (décourage le partage)
          </label>
          <label className="row" style={{ fontWeight: 400 }}>
            <input type="checkbox" name="autopilot" defaultChecked={product.autopilot} /> Pilote automatique : couper seul les variantes perdantes
            (les changements de prix et de texte attendent toujours ton accord)
          </label>
          <button type="submit">Enregistrer</button>
        </form>
        {product.bump_price_xof != null && (
          <>
            <h3>Fichier de l'offre complémentaire</h3>
            <ul>
              {files.filter((f) => f.is_bump).map((f) => <li key={f.id}>{f.filename}</li>)}
            </ul>
            <FileUploader productId={id} userId={user.id} isBump driver={storageDriver()} />
          </>
        )}
      </section>
    </>
  );
}

/** Nombre de champs « prenom » dans les PDF livrés (les 3 premiers, 20 Mo au plus chacun). */
async function nameFieldsIn(productId: string): Promise<number | null> {
  const rows = await q<{ storage_path: string; filename: string }>`
    select storage_path, filename from product_files
    where product_id = ${productId} and not is_bump and lower(filename) like '%.pdf' order by created_at limit 3`;
  let total = 0;
  for (const r of rows) {
    const bytes = await readStoredBytes(r.storage_path, 20 * 1024 * 1024).catch(() => null);
    if (bytes) total += await countNameFields(bytes);
  }
  return total;
}
