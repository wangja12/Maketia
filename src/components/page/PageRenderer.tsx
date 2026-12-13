"use client";
// Affiche une page de vente à partir de son contenu (textes) et de son design (modèle, thème, sections).
// Le même composant sert à la page publique, aux aperçus téléphone et à l'éditeur visuel (mode édition).

import { createContext, createElement, useContext, type CSSProperties, type ReactNode } from "react";
import { formatXof } from "@/lib/core/money.ts";
import type { SalesPageContent } from "@/lib/core/salespage.ts";
import { CaretDown, Check, CheckCircle, Clock, DeviceMobile, EnvelopeSimple, LockSimple, PlayCircle, ShieldCheck, ShoppingCartSimple, TrendUp } from "@phosphor-icons/react";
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

const SHOWN: ReadonlySet<SectionType> = new Set(["hero", "facts", "contents", "faq", "benefits", "price"]);

export function PageRenderer({
  content,
  design,
  product,
  checkout,
  onCta,
  edit,
  notice,
}: {
  content: SalesPageContent;
  design: PageDesign;
  product: RenderProduct;
  checkout?: ReactNode;
  onCta?: () => void;
  edit?: EditApi;
  notice?: ReactNode;
}) {
  const theme = themeById(design.themeId);
  const style = themeVars(design) as unknown as CSSProperties;
  const visible = design.sections.filter((s) => (!s.hidden || edit) && SHOWN.has(s.type));
  const cta = () => {
    if (onCta) onCta();
    else if (typeof document !== "undefined") document.getElementById("pg-commande")?.scrollIntoView({ behavior: "smooth" });
  };
  const ctx: Ctx = { c: content, product, design, cta, checkout };
  const has = (t: SectionType) => visible.some((s) => s.type === t);

  const page = (
    <div className={`pg pg-${theme.id}${theme.dark ? " pg-dark" : ""}`} style={style}>
      {notice}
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
      {visible.map((s) => (
        <Section key={s.type} spec={s} edit={edit}>
          {renderSection(s, ctx)}
        </Section>
      ))}
      <footer className="pg-foot">
        <div className="pg-wrap">© {new Date().getFullYear()} {product.title} · Paiement sécurisé par Maketia</div>
      </footer>
      <div className="pg-sticky">
        <div className="pg-sticky-in">
          <span className="pg-sticky-price">
            <b>{nbsp(formatXof(product.priceXof))}</b>
            <small>Paiement unique</small>
          </span>
          <button type="button" className="pg-btn" onClick={cta}>
            {content.cta}
          </button>
        </div>
      </div>
    </div>
  );
  return edit ? <EditCtx.Provider value={edit}>{page}</EditCtx.Provider> : page;
}

interface Ctx {
  c: SalesPageContent;
  product: RenderProduct;
  design: PageDesign;
  cta: () => void;
  checkout?: ReactNode;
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
      <ShoppingCartSimple {...ICO} className="pg-ico" weight="bold" />
    </button>
  );
}

function renderSection(s: SectionSpec, x: Ctx): ReactNode {
  const { c, product, design } = x;
  const course = product.type === "course";
  switch (s.type) {
    case "hero":
      return (
        <header className="pg-sec pg-tint pg-hero">
          <div className="pg-wrap pg-hero-grid">
            <p className="pg-over pg-hero-over">{product.title}</p>
            <Headline value={c.headline} />
            <div className="pg-hero-visual">
              {design.heroImage ? (
                <img className="pg-hero-img" src={design.heroImage} alt={product.title} decoding="async" />
              ) : (
                <Mockup product={product} pose="hero" />
              )}
            </div>
            <div className="pg-hero-cta">
              <BuyButton c={c} cta={x.cta} />
              <p className="pg-hero-price"><b>{nbsp(formatXof(product.priceXof))}</b> en une seule fois</p>
            </div>
          </div>
        </header>
      );

    case "facts": {
      const days = c.guarantee.match(/(\d{1,3})\s*jours?/i)?.[1];
      const items = [
        { Ico: LockSimple, t: "Paiement 100 % sécurisé" },
        { Ico: EnvelopeSimple, t: course ? "Accès envoyé par e-mail" : "Lien envoyé par e-mail" },
        days ? { Ico: ShieldCheck, t: `Remboursé sous ${days} jours` } : { Ico: DeviceMobile, t: "Lisible sur téléphone" },
      ];
      return (
        <section className="pg-sec pg-trust" aria-label="Nos engagements">
          <div className="pg-wrap pg-trust-row">
            {items.map(({ Ico, t }, i) => (
              <div key={i} className="pg-trust-item">
                <Ico {...ICO} className="pg-trust-ico" weight="light" />
                <span>{t}</span>
              </div>
            ))}
          </div>
        </section>
      );
    }

    case "contents":
      return (
        <section className="pg-sec pg-tint pg-about" id="pg-contenu">
          <div className="pg-wrap">
            <Head over={product.title} title={`C'est quoi, ${product.title} ?`} />
            <div className="pg-two">
              <div className="pg-two-text">
                <T as="h3" className="pg-h3" path="promise" value={c.promise} />
                <T as="p" path="subheadline" value={c.subheadline} />
                {c.contents.length > 0 && (
                  <>
                    <p className="pg-about-list-title">{course ? "Au programme :" : "Dans le guide :"}</p>
                    <ol className="pg-about-list">
                      {c.contents.map((b, i) => (
                        <li key={i}><T path={`contents.${i}`} value={b} /></li>
                      ))}
                    </ol>
                  </>
                )}
              </div>
              <div className="pg-two-visual">
                <Mockup product={product} pose="side" />
              </div>
            </div>
          </div>
        </section>
      );

    case "faq":
      if (!c.faq.length) return null;
      return (
        <section className="pg-sec pg-faq" id="pg-questions">
          <div className="pg-wrap">
            <Head over={product.title} title="Tes questions" />
            <div className="pg-two">
              <div className="pg-faq-list">
                {c.faq.map((f, i) => (
                  <details key={i} className="pg-faq-item" open={i === 0}>
                    <summary>
                      <T path={`faq.${i}.q`} value={f.q} />
                      <CaretDown {...ICO} className="pg-faq-chev" weight="bold" />
                    </summary>
                    <T as="p" path={`faq.${i}.a`} value={f.a} />
                  </details>
                ))}
              </div>
              <div className="pg-two-visual">
                <Mockup product={product} pose="pack" />
              </div>
            </div>
          </div>
        </section>
      );

    case "benefits": {
      const items = c.benefits.slice(0, 3);
      if (!items.length) return null;
      const icons = [TrendUp, Clock, CheckCircle];
      return (
        <section className="pg-sec pg-tint pg-gains">
          <div className="pg-wrap">
            <Head over={product.title} title="Ce que tu y gagnes" />
            <ul className="pg-cols">
              {items.map((b, i) => {
                const Ico = icons[i % icons.length];
                return (
                  <li key={i}>
                    <span className="pg-col-ico"><Ico {...ICO} className="pg-ico" weight="regular" /></span>
                    <T as="p" path={`benefits.${i}`} value={b} />
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      );
    }

    case "price":
      return <Offer x={x} />;

    default:
      return null;
  }
}

function Offer({ x }: { x: Ctx }) {
  const { c, product, cta, checkout } = x;
  const course = product.type === "course";
  const days = c.guarantee.match(/(\d{1,3})\s*jours?/i)?.[1];
  const items = [
    course ? `La formation complète, ${c.contents.length} leçons` : `Le guide complet, ${c.contents.length} parties`,
    ...(c.bonus ? [`En bonus : ${lowerFirst(c.bonus)}`] : []),
    course ? "Ton accès envoyé par e-mail après le paiement" : "Ton lien de téléchargement envoyé par e-mail",
  ];
  return (
    <section className="pg-sec pg-offer-sec" id="pg-commande">
      <div className="pg-wrap">
        <Head over="Paiement unique" title={`Obtiens ${product.title}`} />
        <div className="pg-offer">
          <p className="pg-offer-price">{nbsp(formatXof(product.priceXof))}</p>
          <ul className="pg-offer-list">
            {items.map((t, i) => (
              <li key={i}><Check {...ICO} className="pg-li-ico" weight="bold" /><span>{t}</span></li>
            ))}
          </ul>
          <div className="pg-price-box">{checkout ?? <BuyButton c={c} cta={cta} />}</div>
          <PayLogos />
          {days && <p className="pg-offer-guarantee"><ShieldCheck {...ICO} className="pg-ico" weight="regular" />Satisfait ou remboursé pendant {days} jours</p>}
        </div>
      </div>
    </section>
  );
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
  return (
    <div className="pg-pay-logos">
      {PAY_LOGOS.map((l) => (
        <span key={l.alt} className="pg-pay-logo"><img src={l.src} alt={l.alt} loading="lazy" decoding="async" /></span>
      ))}
    </div>
  );
}

/** Grand titre en capitales. */
function Headline({ value }: { value: string }) {
  return <T as="h1" className="pg-h1" path="headline" value={value} />;
}

/** Maquette du produit dessinée en CSS, sans fond (comme un produit détouré) :
 *  livre en relief pour un guide, écran pour une formation. Trois poses selon l'endroit de la page. */
export function Mockup({ product, pose }: { product: RenderProduct; pose: "hero" | "side" | "pack" }) {
  if (product.type === "course") {
    return (
      <div className={`pg-mock pg-mock-${pose}`} role="img" aria-label={`Aperçu de la formation « ${product.title} »`}>
        <div className="pg-laptop">
          <div className="pg-laptop-screen">
            <PlayCircle {...ICO} className="pg-laptop-play" weight="fill" />
            <span className="pg-laptop-title">{product.title}</span>
            <span className="pg-laptop-bar"><span /></span>
          </div>
          <div className="pg-laptop-base" />
        </div>
        {pose === "pack" && (
          <div className="pg-phone-mock">
            <PlayCircle {...ICO} className="pg-ico" weight="fill" />
          </div>
        )}
      </div>
    );
  }
  return (
    <div className={`pg-mock pg-mock-${pose}`} role="img" aria-label={`Couverture du guide « ${product.title} »`}>
      {pose === "pack" && <Book title={product.title} back />}
      <Book title={product.title} />
    </div>
  );
}

function Book({ title, back }: { title: string; back?: boolean }) {
  return (
    <div className={`pg-book${back ? " pg-book-back" : ""}`}>
      <div className="pg-book-spine" />
      <div className="pg-book-face">
        <span className="pg-book-title">{title}</span>
        <span className="pg-book-rule" />
        <span className="pg-book-foot">Guide pratique</span>
      </div>
      <div className="pg-book-pages" />
    </div>
  );
}

/** Ancien nom gardé pour les imports existants. */
export const Cover = ({ product }: { product: RenderProduct }) => <Mockup product={product} pose="side" />;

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
