"use client";
// Affiche une page de vente à partir de son contenu (textes) et de son design (modèle, thème, sections).
// Le même composant sert à la page publique, aux aperçus téléphone et à l'éditeur visuel (mode édition).

import { createContext, createElement, useContext, type CSSProperties, type ReactNode } from "react";
import { formatXof } from "@/lib/core/money.ts";
import type { SalesPageContent } from "@/lib/core/salespage.ts";
// Icônes Font Awesome 6 Free, style plein (« solid »), choisies par Wang-Ja.
import { FaArrowTrendUp, FaCartShopping, FaCheck, FaChevronDown, FaCircleCheck, FaClock, FaDownload, FaImage, FaStar, FaXmark } from "react-icons/fa6";
import { CodeFrame } from "./CodeFrame.tsx";
import { keptAtLength, themeById, themeVars, type PageDesign, type SectionSpec, type SectionType } from "@/lib/core/design.ts";

/** Avis laissé par une personne qui a payé ce produit (jamais écrit par le créateur ni par l'IA). */
export interface PublicReview {
  name: string;
  rating: number;
  body: string;
  /** Date au format ISO. */
  date: string;
}

export interface RenderProduct {
  title: string;
  type: "file" | "course";
  priceXof: number;
  /** Prix normal barré pendant une promo datée. */
  compareAtXof?: number | null;
  /** Nom public du créateur (profil), utilisé si la page n'en donne pas d'autre. */
  creatorName?: string | null;
  /** Lien de l'extrait gratuit, s'il existe, et sa description (« PDF, 1,2 Mo »). */
  sampleUrl?: string | null;
  sampleLabel?: string | null;
  /** Avis publiés d'acheteurs vérifiés. */
  reviews?: PublicReview[];
}

interface EditApi {
  set: (path: string, value: string) => void;
  selected?: SectionType | null;
  onSection?: (type: SectionType) => void;
}

const EditCtx = createContext<EditApi | null>(null);
/** Toutes les images chargées tout de suite (captures de l'aperçu interne). */
const EagerCtx = createContext(false);

/** Texte modifiable d'un clic en mode édition, texte simple sinon. */
function T({ path, value, as = "span", className }: { path: string; value: string; as?: string; className?: string }) {
  const ed = useContext(EditCtx);
  if (!ed) return createElement(as, { className }, value);
  return createElement(
    as,
    {
      className: className ? `${className} pg-editable` : "pg-editable",
      contentEditable: true,
      suppressContentEditableWarning: true,
      spellCheck: false,
      "data-path": path,
      onBlur: (e: React.FocusEvent<HTMLElement>) => {
        const next = (e.currentTarget.textContent ?? "").trim();
        if (next !== value) ed.set(path, next);
      },
      onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => {
        if (e.key === "Enter") {
          e.preventDefault();
          e.currentTarget.blur();
        }
      },
    },
    value,
  );
}

/* ------------------------------------------------------------------
   Structure de page de vente : héros, preuves concrètes, douleur,

/* ------------------------------------------------------------------
   Page de produit sur le modèle choisi par Wang-Ja (13 déc. 2026) :
   barre de couleur, héros (sur-titre, grand titre en capitales, bouton
   pilule, grande image du produit à droite), bandeau de 3 garanties,
   « C'est quoi » (texte à gauche, image à droite), questions en accordéon
   avec image à droite, 3 colonnes, offre, pied de page de couleur.
   Fonds qui alternent : teinte très pâle de la couleur, puis blanc.
   Sur téléphone, tout s'empile : titre, image, bouton.
   ------------------------------------------------------------------ */

const SHOWN: ReadonlySet<SectionType> = new Set(["hero", "problem", "beforeAfter", "contents", "benefits", "objections", "faq", "ctaband", "price", "fit", "creator", "sample", "reviews"]);

const filled = (xs: string[] | undefined) => (xs ?? []).filter((v) => v.trim());

/** Une section sans texte n'est pas affichée (sauf dans l'éditeur, pour pouvoir la remplir). */
function hasContent(t: SectionType, c: SalesPageContent, product: RenderProduct): boolean {
  switch (t) {
    case "fit": return filled(c.forWho).length > 0;
    case "creator": return !!c.creatorBio?.trim();
    case "sample": return !!product.sampleUrl;
    case "reviews": return (product.reviews?.length ?? 0) > 0;
    case "problem": return c.problem.length > 0;
    case "beforeAfter": return (c.before?.length ?? 0) > 0 && (c.after?.length ?? 0) > 0;
    case "benefits": return c.benefits.length > 0;
    case "objections": return (c.objections?.length ?? 0) > 0;
    case "faq": return c.faq.length > 0;
    default: return true;
  }
}

/** Prix, avec le prix normal barré pendant une promo. */
function PriceTag({ product, plain }: { product: RenderProduct; plain?: boolean }) {
  const now = nbsp(formatXof(product.priceXof));
  return (
    <>
      {plain ? now : <b>{now}</b>}
      {product.compareAtXof ? <> <s className="pg-was" aria-label={`au lieu de ${formatXof(product.compareAtXof)}`}>{nbsp(formatXof(product.compareAtXof))}</s></> : null}
    </>
  );
}

export function PageRenderer({
  content,
  design,
  product,
  checkout,
  onCta,
  edit,
  notice,
  codeHtml,
  eagerImages,
}: {
  content: SalesPageContent;
  design: PageDesign;
  product: RenderProduct;
  checkout?: ReactNode;
  onCta?: () => void;
  edit?: EditApi;
  notice?: ReactNode;
  /** Page en code libre écrite par l'IA du créateur : affichée dans un cadre isolé, avec l'offre Maketia dessous. */
  codeHtml?: string | null;
  eagerImages?: boolean;
}) {
  const theme = themeById(design.themeId);
  const style = themeVars(design) as unknown as CSSProperties;
  // Longueur de page : une section coupée par la longueur choisie reste visible (grisée) dans l'éditeur.
  const visible = design.sections
    .map((s) => (keptAtLength(s.type, design.length, product.priceXof) ? s : { ...s, hidden: true }))
    .filter((s) => (!s.hidden || edit) && SHOWN.has(s.type) && (hasContent(s.type, content, product) || !!edit));
  const cta = () => {
    if (onCta) onCta();
    else if (typeof document !== "undefined") document.getElementById("pg-commande")?.scrollIntoView({ behavior: "smooth" });
  };
  const ctx: Ctx = { c: content, product, design, cta, checkout, edit: !!edit };
  const has = (t: SectionType) => visible.some((s) => s.type === t);

  const page = (
    <div className={`pg pg-${theme.id} pg-st-${design.style ?? "classique"}${theme.dark || design.style === "cinema" ? " pg-dark" : ""}`} style={style}>
      {notice}
      {codeHtml && !edit ? (
        <>
          <CodeFrame
            html={codeHtml}
            title={product.title}
            onBuy={cta}
            values={{
              titre: product.title,
              prix: nbsp(formatXof(product.priceXof)),
              bouton: content.cta,
              imageHaut: design.heroImage,
              imagePresentation: design.aboutImage,
              imageQuestions: design.faqImage,
            }}
          />
          <Offer x={ctx} tint variant="box" />
        </>
      ) : (
        <>
        <nav className="pg-nav" aria-label="Sur cette page">
          <div className="pg-wrap pg-nav-in">
            <span className="pg-nav-name">{product.title}</span>
            <span className="pg-nav-links">
              {has("contents") && <a href="#pg-contenu">Contenu</a>}
              {has("faq") && <a href="#pg-questions">Questions</a>}
              <a href="#pg-commande" className="pg-nav-buy">Acheter</a>
            </span>
          </div>
        </nav>
        {visible.map((s, i) => (
          <Section key={s.type} spec={s} edit={edit}>
            {/* Fonds qui alternent : teinte pâle, puis blanc (le haut de page est toujours teinté). */}
            {renderSection(s, ctx, i % 2 === 0)}
          </Section>
        ))}
        </>
      )}
      <footer className="pg-foot">
        <div className="pg-wrap">© {new Date().getFullYear()} {product.title}</div>
      </footer>
      <div className="pg-sticky">
        <div className="pg-sticky-in">
          <span className="pg-sticky-price">
            <PriceTag product={product} />
          </span>
          <button type="button" className="pg-btn" onClick={cta}>
            {content.cta}
          </button>
        </div>
      </div>
    </div>
  );
  const out = eagerImages ? <EagerCtx.Provider value>{page}</EagerCtx.Provider> : page;
  return edit ? <EditCtx.Provider value={edit}>{out}</EditCtx.Provider> : out;
}

interface Ctx {
  c: SalesPageContent;
  product: RenderProduct;
  design: PageDesign;
  cta: () => void;
  checkout?: ReactNode;
  edit?: boolean;
}

function nbsp(s: string): string {
  return s.replace(/ /g, " ");
}

function Section({ spec, edit, children }: { spec: SectionSpec; edit?: EditApi; children: ReactNode }) {
  if (!children) return null;
  if (!edit) return <>{children}</>;
  const on = edit.selected === spec.type;
  return (
    <div
      className={`pg-block${on ? " on" : ""}${spec.hidden ? " is-hidden" : ""}`}
      onClickCapture={() => edit.onSection?.(spec.type)}
    >
      {children}
    </div>
  );
}

const ICO = { "aria-hidden": true, focusable: "false" } as const;

/** Sur-titre de couleur et titre en capitales, centrés. */
function Head({ over, title }: { over: string; title: string }) {
  return (
    <header className="pg-head">
      <p className="pg-over">{over}</p>
      <h2 className="pg-h2">{title}</h2>
    </header>
  );
}

function BuyButton({ c, cta }: { c: SalesPageContent; cta: () => void }) {
  return (
    <button type="button" className="pg-btn pg-btn-buy" onClick={cta}>
      <T path="cta" value={c.cta} />
      <FaCartShopping {...ICO} className="pg-ico" />
    </button>
  );
}

function renderSection(s: SectionSpec, x: Ctx, tint: boolean): ReactNode {
  const styled = renderStyled(s, x, tint);
  if (styled !== undefined) return styled;
  const { c, product, design } = x;
  const course = product.type === "course";
  const bg = tint ? " pg-tint" : "";
  switch (s.type) {
    case "hero": {
      const v = s.variant;
      const noimg = design.heroImage || x.edit ? "" : " pg-hero-noimg";
      if (v === "center") {
        return (
          <header className={`pg-sec pg-tint pg-hero pg-hero-center${noimg}`}>
            <div className="pg-wrap pg-center-col">
              <p className="pg-over">{product.title}</p>
              <Headline value={c.headline} />
              <T as="p" className="pg-lead" path="subheadline" value={c.subheadline} />
              <div className="pg-hero-cta">
                <BuyButton c={c} cta={x.cta} />
                <p className="pg-hero-price"><PriceTag product={product} /></p>
              </div>
              <ProductImage src={design.heroImage} alt={product.title} slot="hero" className="pg-hero-wide" />
            </div>
          </header>
        );
      }
      const cls = v === "mirror" ? " pg-hero-mirror" : v === "band" ? " pg-hero-band" : "";
      return (
        <header className={`pg-sec${v === "band" ? "" : " pg-tint"} pg-hero${cls}${noimg}`}>
          <div className="pg-wrap pg-hero-grid">
            <p className="pg-over pg-hero-over">{product.title}</p>
            <Headline value={c.headline} />
            <ProductImage src={design.heroImage} alt={product.title} slot="hero" className="pg-hero-visual" />
            <div className="pg-hero-cta">
              {v !== "split" && <T as="p" className="pg-lead pg-hero-lead" path="subheadline" value={c.subheadline} />}
              <BuyButton c={c} cta={x.cta} />
              <p className="pg-hero-price"><PriceTag product={product} /></p>
            </div>
          </div>
        </header>
      );
    }

    case "problem":
      return (
        <section className={`pg-sec${bg} pg-problem`}>
          <div className="pg-wrap pg-narrow">
            <Head over={product.title} title="Tu te reconnais ?" />
            <ul className="pg-pains">
              {c.problem.map((p, i) => (
                <li key={i}><FaXmark {...ICO} className="pg-li-ico pg-li-no" /><T path={`problem.${i}`} value={p} /></li>
              ))}
            </ul>
          </div>
        </section>
      );

    case "beforeAfter":
      return (
        <section className={`pg-sec${bg} pg-ba`}>
          <div className="pg-wrap">
            <Head over={product.title} title="Avant, après" />
            <div className="pg-ba-grid">
              <div className="pg-ba-card pg-ba-before">
                <p className="pg-ba-title">Avant</p>
                <ul>
                  {(c.before ?? []).map((b, i) => (
                    <li key={i}><FaXmark {...ICO} className="pg-li-ico pg-li-no" /><T path={`before.${i}`} value={b} /></li>
                  ))}
                </ul>
              </div>
              <div className="pg-ba-card pg-ba-after">
                <p className="pg-ba-title">Après</p>
                <ul>
                  {(c.after ?? []).map((b, i) => (
                    <li key={i}><FaCheck {...ICO} className="pg-li-ico" /><T path={`after.${i}`} value={b} /></li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>
      );

    case "contents": {
      const title = `C'est quoi, ${product.title} ?`;
      const listTitle = course ? "Au programme" : "Ce que tu reçois";
      if (s.variant === "timeline") {
        return (
          <section className={`pg-sec${bg} pg-about`} id="pg-contenu">
            <div className="pg-wrap">
              <Head over={product.title} title={title} />
              <div className={`pg-two${design.aboutImage || x.edit ? "" : " pg-two-solo"}`}>
                <div className="pg-two-text">
                  <T as="h3" className="pg-h3" path="promise" value={c.promise} />
                  <T as="p" path="subheadline" value={c.subheadline} />
                  <ol className="pg-timeline" aria-label={listTitle}>
                    {c.contents.map((b, i) => (
                      <li key={i}><span className="pg-step-n" aria-hidden>{String(i + 1).padStart(2, "0")}</span><T path={`contents.${i}`} value={b} /></li>
                    ))}
                  </ol>
                </div>
                <ProductImage src={design.aboutImage} alt={product.title} slot="about" className="pg-two-visual" />
              </div>
            </div>
          </section>
        );
      }
      if (s.variant === "cards") {
        return (
          <section className={`pg-sec${bg} pg-about`} id="pg-contenu">
            <div className="pg-wrap">
              <Head over={product.title} title={title} />
              <div className="pg-center-col pg-intro">
                <T as="h3" className="pg-h3" path="promise" value={c.promise} />
                <T as="p" path="subheadline" value={c.subheadline} />
              </div>
              <ProductImage src={design.aboutImage} alt={product.title} slot="about" className="pg-about-wide" />
              <p className="pg-list-title">{listTitle}</p>
              <ul className="pg-cardgrid">
                {c.contents.map((b, i) => (
                  <li key={i}><FaCheck {...ICO} className="pg-li-ico" /><T path={`contents.${i}`} value={b} /></li>
                ))}
              </ul>
            </div>
          </section>
        );
      }
      return (
        <section className={`pg-sec${bg} pg-about`} id="pg-contenu">
          <div className="pg-wrap">
            <Head over={product.title} title={title} />
            <div className={`pg-two${design.aboutImage || x.edit ? "" : " pg-two-solo"}`}>
              <div className="pg-two-text">
                <T as="h3" className="pg-h3" path="promise" value={c.promise} />
                <T as="p" path="subheadline" value={c.subheadline} />
                {c.contents.length > 0 && (
                  <>
                    <p className="pg-about-list-title">{listTitle} :</p>
                    <ul className="pg-about-list">
                      {c.contents.map((b, i) => (
                        <li key={i}><T path={`contents.${i}`} value={b} /></li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
              <ProductImage src={design.aboutImage} alt={product.title} slot="about" className="pg-two-visual" />
            </div>
          </div>
        </section>
      );
    }

    case "fit": {
      const yes = c.forWho ?? [];
      const no = c.notForWho ?? [];
      const item = (key: "forWho" | "notForWho", v: string, i: number, ok: boolean) =>
        !v.trim() && !x.edit ? null : (
          <li key={i}>
            {ok ? <FaCheck {...ICO} className="pg-li-ico" /> : <FaXmark {...ICO} className="pg-li-ico pg-li-no" />}
            <T path={`${key}.${i}`} value={v} />
          </li>
        );
      return (
        <section className={`pg-sec${bg} pg-fit pg-fit-${s.variant}`}>
          <div className="pg-wrap">
            <Head over={product.title} title="Est-ce pour toi ?" />
            <div className={`pg-fit-grid${filled(no).length || x.edit ? "" : " pg-fit-solo"}`}>
              <div className="pg-fit-col pg-fit-yes">
                <p className="pg-fit-title">C'est pour toi si…</p>
                <ul>{yes.map((v, i) => item("forWho", v, i, true))}</ul>
              </div>
              {(filled(no).length > 0 || x.edit) && (
                <div className="pg-fit-col pg-fit-no">
                  <p className="pg-fit-title">Ce n'est pas pour toi si…</p>
                  <ul>{no.map((v, i) => item("notForWho", v, i, false))}</ul>
                </div>
              )}
            </div>
          </div>
        </section>
      );
    }

    case "creator": {
      const name = c.creatorName?.trim() || product.creatorName?.trim() || "";
      return (
        <section className={`pg-sec${bg} pg-creator pg-creator-${s.variant}${design.creatorImage || x.edit ? "" : " pg-creator-noimg"}`}>
          <div className="pg-wrap">
            <div className="pg-creator-in">
              <ProductImage src={design.creatorImage} alt={name || "Le créateur"} slot="creator" className="pg-creator-photo" />
              <div className="pg-creator-text">
                <p className="pg-over">Qui a créé {product.title}</p>
                <T as="h2" className="pg-h2 pg-creator-name" path="creatorName" value={name || (x.edit ? "Ton nom" : "")} />
                <T as="p" className="pg-creator-bio" path="creatorBio" value={c.creatorBio || (x.edit ? "Présente-toi en quelques phrases : ton parcours, pourquoi tu as créé ce produit." : "")} />
              </div>
            </div>
          </div>
        </section>
      );
    }

    case "sample":
      return (
        <section className={`pg-sec${bg} pg-sample pg-sample-${s.variant}`}>
          <div className="pg-wrap">
            <div className="pg-sample-box">
              <div className="pg-sample-text">
                <p className="pg-over">Extrait gratuit</p>
                <h2 className="pg-h2 pg-sample-title">Découvre un extrait avant d'acheter</h2>
                {product.sampleLabel && <p className="pg-sample-meta">{product.sampleLabel}</p>}
              </div>
              {product.sampleUrl ? (
                <a className="pg-btn pg-btn-sample" href={product.sampleUrl} rel="nofollow">
                  <FaDownload {...ICO} className="pg-ico" />
                  <span>Télécharger l'extrait</span>
                </a>
              ) : (
                <p className="pg-sample-meta">Ajoute ton extrait dans la page du produit, rubrique « Extrait gratuit ».</p>
              )}
            </div>
          </div>
        </section>
      );

    case "reviews": {
      const list = product.reviews ?? [];
      const avg = list.length ? list.reduce((t, r) => t + r.rating, 0) / list.length : 0;
      return (
        <section className={`pg-sec${bg} pg-reviews pg-reviews-${s.variant}`}>
          <div className="pg-wrap">
            <Head over={product.title} title="Avis d'acheteurs vérifiés" />
            {list.length === 0 ? (
              <p className="pg-reviews-empty">Les avis de tes acheteurs apparaîtront ici. Seules les personnes qui ont payé ce produit peuvent en laisser un.</p>
            ) : (
              <>
                <p className="pg-reviews-sum">
                  <Stars n={Math.round(avg)} />
                  <b>{avg.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} sur 5</b>
                  <span>· {list.length} avis</span>
                </p>
                <ul className="pg-review-list">
                  {list.map((r, i) => (
                    <li key={i} className="pg-review">
                      <Stars n={r.rating} />
                      <p className="pg-review-body">{r.body}</p>
                      <p className="pg-review-by">
                        {r.name} · Achat vérifié · {new Date(r.date).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}
                      </p>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </section>
      );
    }

    case "faq":
      if (s.variant === "columns") {
        return (
          <section className={`pg-sec${bg} pg-faq pg-faq-cols`} id="pg-questions">
            <div className="pg-wrap">
              <Head over={product.title} title="Tes questions" />
              <dl className="pg-qa-grid">
                {c.faq.map((f, i) => (
                  <div key={i}>
                    <dt><T path={`faq.${i}.q`} value={f.q} /></dt>
                    <dd><T path={`faq.${i}.a`} value={f.a} /></dd>
                  </div>
                ))}
              </dl>
            </div>
          </section>
        );
      }
      return (
        <section className={`pg-sec${bg} pg-faq`} id="pg-questions">
          <div className="pg-wrap">
            <Head over={product.title} title="Tes questions" />
            <div className={`pg-two${design.faqImage || x.edit ? "" : " pg-two-solo"}`}>
              <div className="pg-faq-list">
                {c.faq.map((f, i) => (
                  <details key={i} className="pg-faq-item" open={i === 0}>
                    <summary>
                      <T path={`faq.${i}.q`} value={f.q} />
                      <FaChevronDown {...ICO} className="pg-faq-chev" />
                    </summary>
                    <T as="p" path={`faq.${i}.a`} value={f.a} />
                  </details>
                ))}
              </div>
              <ProductImage src={design.faqImage} alt={product.title} slot="faq" className="pg-two-visual" />
            </div>
          </div>
        </section>
      );

    case "benefits": {
      if (s.variant === "list") {
        return (
          <section className={`pg-sec${bg} pg-gains`}>
            <div className="pg-wrap pg-narrow">
              <Head over={product.title} title="Ce que tu y gagnes" />
              <ul className="pg-checklist">
                {c.benefits.slice(0, 6).map((b, i) => (
                  <li key={i}><span className="pg-check" aria-hidden><FaCheck {...ICO} className="pg-ico" /></span><T path={`benefits.${i}`} value={b} /></li>
                ))}
              </ul>
            </div>
          </section>
        );
      }
      if (s.variant === "numbers") {
        return (
          <section className={`pg-sec${bg} pg-gains`}>
            <div className="pg-wrap">
              <Head over={product.title} title="Ce que tu y gagnes" />
              <ol className="pg-numbers">
                {c.benefits.slice(0, 3).map((b, i) => (
                  <li key={i}><span className="pg-num" aria-hidden>{String(i + 1).padStart(2, "0")}</span><T as="p" path={`benefits.${i}`} value={b} /></li>
                ))}
              </ol>
            </div>
          </section>
        );
      }
      const items = c.benefits.slice(0, 3);
      const icons = [FaArrowTrendUp, FaClock, FaCircleCheck];
      return (
        <section className={`pg-sec${bg} pg-gains`}>
          <div className="pg-wrap">
            <Head over={product.title} title="Ce que tu y gagnes" />
            <ul className="pg-cols">
              {items.map((b, i) => {
                const Ico = icons[i % icons.length];
                return (
                  <li key={i}>
                    <span className="pg-col-ico"><Ico {...ICO} className="pg-ico" /></span>
                    <T as="p" path={`benefits.${i}`} value={b} />
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      );
    }

    case "objections":
      return (
        <section className={`pg-sec${bg} pg-objections`}>
          <div className="pg-wrap">
            <Head over={product.title} title="Tu hésites encore ?" />
            <ul className="pg-obj-grid">
              {(c.objections ?? []).map((o, i) => (
                <li key={i}>
                  <T as="p" className="pg-obj-q" path={`objections.${i}.q`} value={o.q} />
                  <T as="p" path={`objections.${i}.a`} value={o.a} />
                </li>
              ))}
            </ul>
          </div>
        </section>
      );

    case "ctaband":
      return (
        <section className="pg-sec pg-band pg-ctaband">
          <div className="pg-wrap pg-center-col">
            {/* Rappel court : le nom et le prix, sans répéter une phrase déjà lue plus haut. */}
            <h2 className="pg-h2">{product.title}</h2>
            <p className="pg-band-price"><PriceTag product={product} /></p>
            <BuyButton c={c} cta={x.cta} />
          </div>
        </section>
      );

    case "price":
      return <Offer x={x} tint={tint} variant={s.variant} />;

    default:
      return null;
  }
}

/** Ce que contient l'offre, tiré du produit seulement. */
function offerItems(x: Ctx): string[] {
  const { c, product } = x;
  return [
    product.type === "course" ? `La formation complète, ${c.contents.length} leçons` : `Tout le contenu, ${c.contents.length} parties`,
    ...(c.bonus ? [`En bonus : ${lowerFirst(c.bonus)}`] : []),
  ];
}

/** Bloc d'achat : le formulaire de paiement (page publique) ou le bouton (aperçu), puis les moyens de paiement. */
function BuyBlock({ x }: { x: Ctx }) {
  return (
    <>
      <div className="pg-price-box">{x.checkout ?? <BuyButton c={x.c} cta={x.cta} />}</div>
      {!x.checkout && <PayLogos />}
    </>
  );
}

function OfferBox({ x, className = "" }: { x: Ctx; className?: string }) {
  return (
    <div className={`pg-offer${className ? ` ${className}` : ""}`}>
      <p className="pg-offer-price"><PriceTag product={x.product} plain /></p>
      <ul className="pg-offer-list">
        {offerItems(x).map((t, i) => (
          <li key={i}><FaCheck {...ICO} className="pg-li-ico" /><span>{t}</span></li>
        ))}
      </ul>
      <BuyBlock x={x} />
    </div>
  );
}

function Offer({ x, tint, variant }: { x: Ctx; tint: boolean; variant: string }) {
  const { product } = x;
  const box = <OfferBox x={x} />;
  // Deux colonnes seulement avec une image à montrer à côté de l'offre (une image que la page n'affiche pas déjà).
  // Sinon, l'offre seule : aucune phrase ni liste déjà lue plus haut n'est répétée.
  const side = variant === "split" ? splitImage(x.design) : null;
  if (side) {
    return (
      <section className={`pg-sec${tint ? " pg-tint" : ""} pg-offer-sec pg-offer-split`} id="pg-commande">
        <div className="pg-wrap">
          <Head over={product.title} title={`Obtiens ${product.title}`} />
          <div className="pg-split">
            <ProductImage src={side} alt={product.title} slot="faq" className="pg-split-visual" />
            {box}
          </div>
        </div>
      </section>
    );
  }
  return (
    <section className={`pg-sec${variant === "band" ? " pg-band" : tint ? " pg-tint" : ""} pg-offer-sec`} id="pg-commande">
      <div className="pg-wrap">
        <Head over={product.title} title={`Obtiens ${product.title}`} />
        {box}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------
   Styles nouveaux (14 déc. 2026) : Éditorial, Lettre, Mosaïque, Cinéma, Programme.
   Chaque variante ci-dessous n'existe que dans un de ces styles. Les textes affichés
   viennent du contenu de la page ou du produit ; rien n'est inventé.
   Renvoie undefined pour les variantes du style classique.
   ------------------------------------------------------------------ */
function renderStyled(s: SectionSpec, x: Ctx, tint: boolean): ReactNode | undefined {
  const { c, product, design } = x;
  const course = product.type === "course";
  const price = nbsp(formatXof(product.priceXof));
  const unit = course ? "leçon" : "partie";
  const key = `${s.type}:${s.variant}`;
  switch (key) {
    /* ---------- Éditorial ---------- */
    case "hero:editorial":
      return (
        <header className="pg-sec pg-hero pg-ed-hero">
          <div className="pg-wrap pg-ed-col">
            <p className="pg-ed-kicker"><span>{product.title}</span><span>{price}</span></p>
            <Headline value={c.headline} />
            <T as="p" className="pg-ed-lead" path="subheadline" value={c.subheadline} />
            <div className="pg-ed-cta"><BuyButton c={c} cta={x.cta} /></div>
          </div>
          <div className="pg-wrap">
            <ProductImage src={design.heroImage} alt={product.title} slot="hero" className="pg-ed-figure" />
          </div>
        </header>
      );
    case "problem:quote":
      return (
        <section className={`pg-sec pg-quotes${tint ? " pg-tint" : ""}`}>
          <div className="pg-wrap pg-ed-col">
            <p className="pg-ed-label">Tu te reconnais ?</p>
            <ul className="pg-quote-list">
              {c.problem.map((p, i) => (
                <li key={i}><T path={`problem.${i}`} value={p} /></li>
              ))}
            </ul>
          </div>
        </section>
      );
    case "contents:toc":
      return (
        <section className={`pg-sec pg-about${tint ? " pg-tint" : ""}`} id="pg-contenu">
          <div className="pg-wrap pg-ed-col">
            <p className="pg-ed-label">{course ? "Au programme" : "Sommaire"}</p>
            <T as="h2" className="pg-h2" path="promise" value={c.promise} />
            <ProductImage src={design.aboutImage} alt={product.title} slot="about" className="pg-ed-figure pg-ed-figure-sm" />
            <ol className="pg-toc">
              {c.contents.map((b, i) => (
                <li key={i}>
                  <T path={`contents.${i}`} value={b} />
                  <span className="pg-toc-dots" aria-hidden />
                  <span className="pg-toc-n">{String(i + 1).padStart(2, "0")}</span>
                </li>
              ))}
            </ol>
          </div>
        </section>
      );
    case "benefits:rules":
      return (
        <section className={`pg-sec pg-gains${tint ? " pg-tint" : ""}`}>
          <div className="pg-wrap">
            <div className="pg-ed-col"><p className="pg-ed-label">Ce que tu y gagnes</p></div>
            <ul className="pg-rules">
              {c.benefits.slice(0, 4).map((b, i) => (
                <li key={i}><span className="pg-rules-n" aria-hidden>{String(i + 1).padStart(2, "0")}</span><T as="p" path={`benefits.${i}`} value={b} /></li>
              ))}
            </ul>
          </div>
        </section>
      );
    case "price:ticket":
      return (
        <section className={`pg-sec pg-offer-sec${tint ? " pg-tint" : ""}`} id="pg-commande">
          <div className="pg-wrap pg-ed-col">
            <p className="pg-ed-label">Obtenir {product.title}</p>
            <OfferBox x={x} className="pg-ticket" />
          </div>
        </section>
      );
    case "faq:rules":
      return (
        <section className={`pg-sec pg-faq${tint ? " pg-tint" : ""}`} id="pg-questions">
          <div className="pg-wrap pg-ed-col">
            <p className="pg-ed-label">Tes questions</p>
            <dl className="pg-qa-rules">
              {c.faq.map((f, i) => (
                <div key={i}>
                  <dt><T path={`faq.${i}.q`} value={f.q} /></dt>
                  <dd><T path={`faq.${i}.a`} value={f.a} /></dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      );

    /* ---------- Lettre ---------- */
    case "hero:letter":
      return (
        <header className="pg-sec pg-hero pg-letter-sec pg-letter-top">
          <div className="pg-letter">
            <p className="pg-letter-kicker">{product.title}</p>
            <Headline value={c.headline} />
            <ProductImage src={design.heroImage} alt={product.title} slot="hero" className="pg-letter-img" />
            <p className="pg-letter-hello">Bonjour,</p>
            <T as="p" path="subheadline" value={c.subheadline} />
          </div>
        </header>
      );
    case "problem:letter":
      return (
        <section className="pg-sec pg-letter-sec">
          <div className="pg-letter">
            <p>Peut-être que tu te reconnais ici :</p>
            <ul className="pg-letter-list">
              {c.problem.map((p, i) => (
                <li key={i}><T path={`problem.${i}`} value={p} /></li>
              ))}
            </ul>
          </div>
        </section>
      );
    case "contents:letter":
      return (
        <section className="pg-sec pg-letter-sec" id="pg-contenu">
          <div className="pg-letter">
            <T as="h2" className="pg-letter-h" path="promise" value={c.promise} />
            <ProductImage src={design.aboutImage} alt={product.title} slot="about" className="pg-letter-img" />
            <p>{course ? "Voici le programme, leçon par leçon :" : "Voici ce que tu reçois, partie par partie :"}</p>
            <ol className="pg-letter-ol">
              {c.contents.map((b, i) => (
                <li key={i}><T path={`contents.${i}`} value={b} /></li>
              ))}
            </ol>
          </div>
        </section>
      );
    case "benefits:letter":
      return (
        <section className="pg-sec pg-letter-sec">
          <div className="pg-letter">
            <p>Concrètement, voici ce que ça change pour toi :</p>
            <ul className="pg-letter-checks">
              {c.benefits.slice(0, 6).map((b, i) => (
                <li key={i}><FaCheck {...ICO} className="pg-li-ico" /><T path={`benefits.${i}`} value={b} /></li>
              ))}
            </ul>
          </div>
        </section>
      );
    case "price:letter":
      return (
        <section className="pg-sec pg-letter-sec pg-offer-sec" id="pg-commande">
          <div className="pg-letter">
            <h2 className="pg-letter-h">Le prix</h2>
            <p>
              {offerItems(x).map((t) => t.replace(/[.\s]+$/, "")).join(". ")}. Le tout pour <b className="pg-letter-price">{price}</b>.
            </p>
            <div className="pg-letter-buy"><BuyBlock x={x} /></div>
          </div>
        </section>
      );
    case "faq:ps":
      return (
        <section className="pg-sec pg-letter-sec pg-faq" id="pg-questions">
          <div className="pg-letter">
            {c.faq.map((f, i) => (
              <div key={i} className="pg-ps">
                <p className="pg-ps-q">{i === 0 && <><span className="pg-ps-tag">P.S.</span> </>}<T path={`faq.${i}.q`} value={f.q} /></p>
                <T as="p" path={`faq.${i}.a`} value={f.a} />
              </div>
            ))}
          </div>
        </section>
      );

    /* ---------- Mosaïque ---------- */
    case "hero:bento":
      return (
        <header className="pg-sec pg-hero pg-bento-hero">
          <div className={`pg-wrap pg-bento${design.heroImage || x.edit ? "" : " pg-bento-noimg"}`}>
            <div className="pg-tile pg-tile-title">
              <p className="pg-over">{product.title}</p>
              <Headline value={c.headline} />
              <T as="p" className="pg-lead" path="subheadline" value={c.subheadline} />
            </div>
            {(design.heroImage || x.edit) && (
              <div className="pg-tile pg-tile-img"><ProductImage src={design.heroImage} alt={product.title} slot="hero" className="pg-tile-pic" /></div>
            )}
            <div className="pg-tile pg-tile-price">
              <p className="pg-tile-label">{course ? `${c.contents.length} leçons` : `${c.contents.length} parties`}</p>
              <p className="pg-tile-big">{price}</p>
            </div>
            <div className="pg-tile pg-tile-cta"><BuyButton c={c} cta={x.cta} /></div>
          </div>
        </header>
      );
    case "benefits:bento": {
      const icons = [FaArrowTrendUp, FaClock, FaCircleCheck, FaCheck];
      return (
        <section className="pg-sec pg-gains">
          <div className="pg-wrap">
            <Head over={product.title} title="Ce que tu y gagnes" />
            <ul className="pg-bento-grid">
              {c.benefits.slice(0, 4).map((b, i) => {
                const Ico = icons[i % icons.length];
                return (
                  <li key={i} className={`pg-tile${i === 0 ? " pg-tile-wide pg-tile-accent" : ""}`}>
                    <Ico {...ICO} className="pg-ico pg-tile-ico" />
                    <T as="p" path={`benefits.${i}`} value={b} />
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      );
    }
    case "contents:bento":
      return (
        <section className="pg-sec pg-about" id="pg-contenu">
          <div className="pg-wrap">
            <Head over={product.title} title={`C'est quoi, ${product.title} ?`} />
            <div className="pg-bento-about">
              <div className="pg-tile pg-tile-promise">
                <T as="h3" className="pg-h3" path="promise" value={c.promise} />
                <ProductImage src={design.aboutImage} alt={product.title} slot="about" className="pg-tile-pic" />
              </div>
              <ol className="pg-bento-list">
                {c.contents.map((b, i) => (
                  <li key={i} className="pg-tile"><span className="pg-tile-label">{unit} {i + 1}</span><T path={`contents.${i}`} value={b} /></li>
                ))}
              </ol>
            </div>
          </div>
        </section>
      );
    case "price:bento":
      return (
        <section className="pg-sec pg-offer-sec" id="pg-commande">
          <div className="pg-wrap">
            <Head over={product.title} title={`Obtiens ${product.title}`} />
            <div className="pg-bento-offer">
              <div className="pg-tile pg-tile-accent">
                <p className="pg-tile-label">Tu reçois</p>
                <ul className="pg-offer-list">
                  {offerItems(x).map((t, i) => (
                    <li key={i}><FaCheck {...ICO} className="pg-li-ico" /><span>{t}</span></li>
                  ))}
                </ul>
              </div>
              <div className="pg-tile pg-tile-pay">
                <p className="pg-offer-price">{price}</p>
                <BuyBlock x={x} />
              </div>
            </div>
          </div>
        </section>
      );

    /* ---------- Cinéma ---------- */
    case "hero:cinema":
      return (
        <header className={`pg-hero pg-cinema${design.heroImage ? "" : " pg-cinema-noimg"}`}>
          {design.heroImage && <img className="pg-cinema-bg" src={design.heroImage} alt="" decoding="async" loading="eager" />}
          <div className="pg-wrap pg-cinema-in">
            <p className="pg-over">{product.title}</p>
            <Headline value={c.headline} />
            <T as="p" className="pg-lead" path="subheadline" value={c.subheadline} />
            <div className="pg-cinema-cta">
              <BuyButton c={c} cta={x.cta} />
              <p className="pg-hero-price"><b>{price}</b></p>
            </div>
          </div>
        </header>
      );

    /* ---------- Programme ---------- */
    case "hero:program":
      return (
        <header className="pg-hero pg-program">
          <div className={`pg-program-banner${design.heroImage ? "" : " pg-program-noimg"}`}>
            {design.heroImage && <img src={design.heroImage} alt="" decoding="async" loading="eager" />}
            <div className="pg-wrap pg-program-title">
              <p className="pg-over">{product.title}</p>
              <Headline value={c.headline} />
            </div>
          </div>
          <div className="pg-sec pg-program-info">
            <div className="pg-wrap">
              <dl className="pg-facts">
                <div><dt>Format</dt><dd>{course ? "Formation en ligne" : "Produit à télécharger"}</dd></div>
                <div><dt>Contenu</dt><dd>{c.contents.length} {unit}s</dd></div>
                <div><dt>Prix</dt><dd>{price}</dd></div>
              </dl>
              <div className="pg-program-intro">
                <T as="p" className="pg-lead" path="subheadline" value={c.subheadline} />
                <BuyButton c={c} cta={x.cta} />
              </div>
            </div>
          </div>
        </header>
      );
    case "contents:syllabus":
      return (
        <section className={`pg-sec pg-about${tint ? " pg-tint" : ""}`} id="pg-contenu">
          <div className="pg-wrap pg-side">
            <header className="pg-side-head">
              <p className="pg-over">{course ? "Programme" : "Contenu"}</p>
              <h2 className="pg-h2">{course ? "Leçon par leçon" : "Partie par partie"}</h2>
            </header>
            <div>
              <T as="h3" className="pg-h3" path="promise" value={c.promise} />
              <ol className="pg-syllabus">
                {c.contents.map((b, i) => (
                  <li key={i}><span className="pg-syl-n">{unit} {String(i + 1).padStart(2, "0")}</span><T path={`contents.${i}`} value={b} /></li>
                ))}
              </ol>
              <ProductImage src={design.aboutImage} alt={product.title} slot="about" className="pg-syl-img" />
            </div>
          </div>
        </section>
      );
    default:
      return undefined;
  }
}

function splitImage(d: PageDesign): string | null {
  const faq = d.sections.find((s) => s.type === "faq");
  const faqShowsImage = !!faq && !faq.hidden && faq.variant !== "columns";
  return !faqShowsImage && d.faqImage ? d.faqImage : null;
}

function lowerFirst(s: string): string {
  return s ? s.charAt(0).toLowerCase() + s.slice(1) : s;
}

const PAY_LOGOS = [
  { src: "/logos/paiement/wave.png", alt: "Wave" },
  { src: "/logos/paiement/orange-money.svg", alt: "Orange Money" },
  { src: "/logos/paiement/mtn.svg", alt: "MTN Mobile Money" },
  { src: "/logos/paiement/moov-africa.png", alt: "Moov Money" },
  { src: "/logos/paiement/visa.svg", alt: "Visa" },
  { src: "/logos/paiement/mastercard.svg", alt: "Mastercard" },
];

function Stars({ n }: { n: number }) {
  return (
    <span className="pg-stars" role="img" aria-label={`${n} étoile${n > 1 ? "s" : ""} sur 5`}>
      {[1, 2, 3, 4, 5].map((k) => <FaStar key={k} {...ICO} className={k <= n ? "on" : ""} />)}
    </span>
  );
}

function PayLogos() {
  const eager = useContext(EagerCtx);
  return (
    <div className="pg-pay-logos">
      {PAY_LOGOS.map((l) => (
        <span key={l.alt} className="pg-pay-logo"><img src={l.src} alt={l.alt} loading={eager ? "eager" : "lazy"} decoding="async" /></span>
      ))}
    </div>
  );
}

/** Grand titre en capitales. */
function Headline({ value }: { value: string }) {
  return <T as="h1" className="pg-h1" path="headline" value={value} />;
}

/** Image choisie par le créateur (photo, couverture, capture, maquette : n'importe quel produit).
 *  Elle garde ses proportions, sans déformation ni recadrage. Sans image, rien n'est affiché sur la page publique ;
 *  dans l'éditeur, un emplacement vide neutre montre où elle ira. */
function ProductImage({ src, alt, slot, className }: { src?: string | null; alt: string; slot: "hero" | "about" | "faq" | "creator"; className: string }) {
  const ed = useContext(EditCtx);
  const eager = useContext(EagerCtx);
  if (src) {
    return (
      <div className={`${className} pg-img pg-img-${slot}`}>
        <img src={src} alt={alt} decoding="async" loading={slot === "hero" || eager ? "eager" : "lazy"} />
      </div>
    );
  }
  if (!ed) return null;
  return (
    <div className={`${className} pg-img pg-img-${slot}`}>
      <div className="pg-img-empty">
        <FaImage {...ICO} className="pg-ico" />
        <span>Ton image ici</span>
      </div>
    </div>
  );
}

/** Ancien nom gardé pour les imports existants : plus de visuel dessiné, l'image vient du créateur. */
export const Cover = (_: { product: RenderProduct }) => null;

export function setContentPath(c: SalesPageContent, path: string, value: string): SalesPageContent {
  const next = structuredClone(c) as unknown as Record<string, unknown>;
  const parts = path.split(".");
  let cur: Record<string, unknown> | unknown[] = next;
  for (let i = 0; i < parts.length - 1; i++) {
    const k = parts[i];
    const child = Array.isArray(cur) ? cur[Number(k)] : cur[k];
    if (child === undefined || child === null || typeof child !== "object") return c;
    cur = child as Record<string, unknown> | unknown[];
  }
  const last = parts[parts.length - 1];
  if (Array.isArray(cur)) cur[Number(last)] = value;
  else cur[last] = value;
  return next as unknown as SalesPageContent;
}
