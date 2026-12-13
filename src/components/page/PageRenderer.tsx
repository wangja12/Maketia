"use client";
// Affiche une page de vente à partir de son contenu (textes) et de son design (modèle, thème, sections).
// Le même composant sert à la page publique, aux aperçus téléphone et à l'éditeur visuel (mode édition).

import { createContext, createElement, useContext, type CSSProperties, type ReactNode } from "react";
import { formatXof } from "@/lib/core/money.ts";
import type { SalesPageContent } from "@/lib/core/salespage.ts";
// Icônes Font Awesome 6 Free, style plein (« solid »), choisies par Wang-Ja.
import { FaArrowTrendUp, FaCartShopping, FaCheck, FaChevronDown, FaCircleCheck, FaClock, FaImage, FaXmark } from "react-icons/fa6";
import { CodeFrame } from "./CodeFrame.tsx";
import { themeById, themeVars, type PageDesign, type SectionSpec, type SectionType } from "@/lib/core/design.ts";

export interface RenderProduct {
  title: string;
  type: "file" | "course";
  priceXof: number;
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

const SHOWN: ReadonlySet<SectionType> = new Set(["hero", "problem", "beforeAfter", "contents", "benefits", "objections", "faq", "ctaband", "price"]);

/** Une section sans texte n'est pas affichée (sauf dans l'éditeur, pour pouvoir la remplir). */
function hasContent(t: SectionType, c: SalesPageContent): boolean {
  switch (t) {
    case "problem": return c.problem.length > 0;
    case "beforeAfter": return (c.before?.length ?? 0) > 0 && (c.after?.length ?? 0) > 0;
    case "benefits": return c.benefits.length > 0;
    case "objections": return (c.objections?.length ?? 0) > 0;
    case "faq": return c.faq.length > 0;
    default: return true;
  }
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
  const visible = design.sections.filter((s) => (!s.hidden || edit) && SHOWN.has(s.type) && (hasContent(s.type, content) || !!edit));
  const cta = () => {
    if (onCta) onCta();
    else if (typeof document !== "undefined") document.getElementById("pg-commande")?.scrollIntoView({ behavior: "smooth" });
  };
  const ctx: Ctx = { c: content, product, design, cta, checkout, edit: !!edit };
  const has = (t: SectionType) => visible.some((s) => s.type === t);

  const page = (
    <div className={`pg pg-${theme.id}${theme.dark ? " pg-dark" : ""}`} style={style}>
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
            <b>{nbsp(formatXof(product.priceXof))}</b>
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
                <p className="pg-hero-price"><b>{nbsp(formatXof(product.priceXof))}</b></p>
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
              <p className="pg-hero-price"><b>{nbsp(formatXof(product.priceXof))}</b></p>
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
            <p className="pg-band-price"><b>{nbsp(formatXof(product.priceXof))}</b></p>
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

function Offer({ x, tint, variant }: { x: Ctx; tint: boolean; variant: string }) {
  const { c, product, cta, checkout } = x;
  const course = product.type === "course";
  const items = [
    course ? `La formation complète, ${c.contents.length} leçons` : `Tout le contenu, ${c.contents.length} parties`,
    ...(c.bonus ? [`En bonus : ${lowerFirst(c.bonus)}`] : []),
  ];
  const box = (
    <div className="pg-offer">
      <p className="pg-offer-price">{nbsp(formatXof(product.priceXof))}</p>
      <ul className="pg-offer-list">
        {items.map((t, i) => (
          <li key={i}><FaCheck {...ICO} className="pg-li-ico" /><span>{t}</span></li>
        ))}
      </ul>
      <div className="pg-price-box">{checkout ?? <BuyButton c={c} cta={cta} />}</div>
      {!checkout && <PayLogos />}
    </div>
  );
  if (variant === "split") {
    return (
      <section className={`pg-sec${tint ? " pg-tint" : ""} pg-offer-sec pg-offer-split`} id="pg-commande">
        <div className="pg-wrap">
          <Head over={product.title} title={`Obtiens ${product.title}`} />
          <div className="pg-split">
            <div className="pg-split-text">
              <T as="h3" className="pg-h3" path="promise" value={c.promise} />
              {/* Rien de déjà vu plus haut : ni la liste du contenu, ni une photo répétée. La 3e image du créateur
                  si la foire aux questions ne l'affiche pas, sinon la phrase d'accroche. */}
              {splitImage(x.design) ? (
                <ProductImage src={splitImage(x.design)} alt={product.title} slot="faq" className="pg-split-visual" />
              ) : (
                <T as="p" className="pg-lead pg-split-lead" path="subheadline" value={c.subheadline} />
              )}
            </div>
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
function ProductImage({ src, alt, slot, className }: { src?: string | null; alt: string; slot: "hero" | "about" | "faq"; className: string }) {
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
