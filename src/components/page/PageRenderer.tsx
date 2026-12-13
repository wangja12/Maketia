"use client";
// Affiche une page de vente à partir de son contenu (textes) et de son design (modèle, thème, sections).
// Le même composant sert à la page publique, aux aperçus téléphone et à l'éditeur visuel (mode édition).

import { createContext, createElement, useContext, type CSSProperties, type ReactNode } from "react";
import { formatXof } from "@/lib/core/money.ts";
import type { SalesPageContent } from "@/lib/core/salespage.ts";
import { keyFacts, splitAccent } from "@/lib/core/pagetext.ts";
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
   solution, contenu, bénéfices, déroulé, offre et prix, garantie,
   questions, dernier appel. Pensée téléphone d'abord : une colonne,
   gros boutons pleine largeur, sections qui alternent de fond.
   ------------------------------------------------------------------ */

/** Sections posées sur le fond « surface » pour rythmer la page. */
const TONED: ReadonlySet<SectionType> = new Set(["problem", "benefits", "objections", "guarantee", "faq"]);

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
  const visible = design.sections.filter((s) => !s.hidden || edit);
  const cta = () => onCta?.();
  const ctx: Ctx = { c: content, product, design, cta, checkout };

  const page = (
    <div
      className={`pg pg-${theme.id} pg-head-${theme.headFont} pg-accent-${theme.accentWords ?? "none"}${theme.pill ? " pg-pill" : ""}${theme.dark ? " pg-dark" : ""}`}
      style={style}
    >
      {notice}
      {visible.map((s) => (
        <Section key={s.type} spec={s} edit={edit}>
          {renderSection(s, ctx)}
        </Section>
      ))}
      <div className="pg-sticky">
        <div className="pg-sticky-in">
          <span className="pg-sticky-price">
            <b>{nbsp(formatXof(product.priceXof))}</b>
            <small>Accès immédiat</small>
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

function Sec({ type, variant, children, id, label }: { type: SectionType; variant?: string; children: ReactNode; id?: string; label?: string }) {
  return (
    <section
      className={`pg-sec pg-${type}${variant ? ` pg-${type}-${variant}` : ""}${TONED.has(type) ? " pg-tone" : ""}`}
      id={id}
      aria-label={label}
    >
      <div className="pg-wrap">{children}</div>
    </section>
  );
}

function Head({ eyebrow, title, sub }: { eyebrow?: string; title: string; sub?: string }) {
  return (
    <header className="pg-head">
      {eyebrow && <p className="pg-eyebrow">{eyebrow}</p>}
      <h2 className="pg-h2">{title}</h2>
      {sub && <p className="pg-lead">{sub}</p>}
    </header>
  );
}

function CtaButton({ c, cta, price, product }: { c: SalesPageContent; cta: () => void; price?: boolean; product: RenderProduct }) {
  return (
    <button type="button" className="pg-btn pg-btn-lg" onClick={cta}>
      <T path="cta" value={c.cta} />
      {price && <span className="pg-btn-price">{nbsp(formatXof(product.priceXof))}</span>}
      <Icon name="arrow" />
    </button>
  );
}

function renderSection(s: SectionSpec, x: Ctx): ReactNode {
  const { c, product } = x;
  switch (s.type) {
    case "hero":
      return <Hero variant={s.variant} x={x} />;

    case "facts": {
      const items = keyFacts(c, product).filter((f) => f.big !== "+1").slice(0, 3);
      if (items.length < 2) return null;
      return (
        <section className="pg-sec pg-facts" aria-label="L'essentiel en bref">
          <div className="pg-wrap pg-facts-row">
            {items.map((f, i) => (
              <div key={i} className="pg-fact">
                <span className="pg-fact-ico"><Icon name={factIcon(f.label)} /></span>
                <span className="pg-fact-txt"><b>{f.big}</b><small>{f.label}</small></span>
              </div>
            ))}
          </div>
        </section>
      );
    }

    case "pay":
      return (
        <section className="pg-sec pg-pay" aria-label="Moyens de paiement acceptés">
          <div className="pg-wrap">
            <p className="pg-pay-title">Paiement accepté</p>
            <PayLogos />
          </div>
        </section>
      );

    case "problem":
      if (!c.problem.length) return null;
      return (
        <Sec type="problem" variant={s.variant}>
          <Head eyebrow="Le problème" title="Tu te reconnais ?" />
          <ul className="pg-list pg-list-x">
            {c.problem.map((p, i) => (
              <li key={i}>
                <span className="pg-li-ico"><Icon name="x" /></span>
                <T path={`problem.${i}`} value={p} />
              </li>
            ))}
          </ul>
        </Sec>
      );

    case "promise":
      return (
        <Sec type="promise" variant={s.variant}>
          <p className="pg-eyebrow">La solution</p>
          <h2 className="pg-h2">{product.title}</h2>
          <T as="p" className="pg-promise-text" path="promise" value={c.promise} />
        </Sec>
      );

    case "beforeAfter": {
      const before = c.before?.length ? c.before : c.problem.slice(0, 3);
      const after = c.after?.length ? c.after : c.benefits.slice(0, 3);
      const bp = c.before?.length ? "before" : "problem";
      const ap = c.after?.length ? "after" : "benefits";
      return (
        <Sec type="beforeAfter">
          <Head eyebrow="Ce qui change" title="Avant, et après le guide" />
          <div className="pg-ba-grid">
            <div className="pg-card pg-ba-before">
              <p className="pg-ba-label">Avant</p>
              <ul className="pg-list pg-list-x">
                {before.map((t, i) => (
                  <li key={i}><span className="pg-li-ico"><Icon name="x" /></span><T path={`${bp}.${i}`} value={t} /></li>
                ))}
              </ul>
            </div>
            <div className="pg-card pg-ba-after">
              <p className="pg-ba-label">Après</p>
              <ul className="pg-list pg-list-check">
                {after.map((t, i) => (
                  <li key={i}><span className="pg-li-ico"><Icon name="check" /></span><T path={`${ap}.${i}`} value={t} /></li>
                ))}
              </ul>
            </div>
          </div>
        </Sec>
      );
    }

    case "benefits":
      return (
        <Sec type="benefits" variant={s.variant}>
          <Head eyebrow="Pour toi" title="Ce que tu y gagnes" />
          <ul className="pg-benefit-grid">
            {c.benefits.map((b, i) => (
              <li key={i} className="pg-card pg-benefit">
                <span className="pg-benefit-ico"><Icon name="check" /></span>
                <T path={`benefits.${i}`} value={b} />
              </li>
            ))}
          </ul>
        </Sec>
      );

    case "contents":
      if (!c.contents.length) return null;
      return (
        <Sec type="contents" variant={s.variant} id="pg-contenu">
          <Head
            eyebrow={product.type === "course" ? "Le programme" : "Le contenu"}
            title={product.type === "course" ? "Ce que tu vas apprendre" : "Ce que tu reçois"}
            sub={`${c.contents.length} ${product.type === "course" ? "leçons" : "parties"}, dans l'ordre où tu vas les suivre.`}
          />
          <ol className="pg-modules">
            {c.contents.map((b, i) => (
              <li key={i} className="pg-module">
                <span className="pg-module-n">{String(i + 1).padStart(2, "0")}</span>
                <ModuleText i={i} value={b} />
              </li>
            ))}
          </ol>
        </Sec>
      );

    case "objections": {
      const items = c.objections?.length ? c.objections : c.faq;
      const base = c.objections?.length ? "objections" : "faq";
      return (
        <Sec type="objections">
          <Head eyebrow="Tes doutes" title="Tu hésites encore ?" />
          <div className="pg-obj-grid">
            {items.map((o, i) => (
              <div key={i} className="pg-card pg-obj">
                <T as="p" className="pg-obj-q" path={`${base}.${i}.q`} value={o.q} />
                <T as="p" className="pg-obj-a" path={`${base}.${i}.a`} value={o.a} />
              </div>
            ))}
          </div>
        </Sec>
      );
    }

    case "how":
      return (
        <Sec type="how">
          <Head eyebrow="Simple et rapide" title="Comment ça se passe" />
          <ol className="pg-steps">
            {HOW(product).map((st, i) => (
              <li key={i} className="pg-step">
                <span className="pg-step-n">{i + 1}</span>
                <span className="pg-step-txt"><b>{st.t}</b><span>{st.d}</span></span>
              </li>
            ))}
          </ol>
        </Sec>
      );

    case "bonus":
      if (!c.bonus) return null;
      return (
        <Sec type="bonus">
          <div className="pg-card pg-bonus-card">
            <span className="pg-bonus-ico"><Icon name="gift" /></span>
            <div>
              <p className="pg-bonus-tag">Bonus offert</p>
              <T as="p" className="pg-bonus-text" path="bonus" value={c.bonus} />
            </div>
          </div>
        </Sec>
      );

    case "guarantee":
      if (!c.guarantee) return null;
      return (
        <Sec type="guarantee" variant={s.variant}>
          <div className="pg-guarantee-box">
            <span className="pg-guarantee-ico"><Icon name="shield" /></span>
            <div>
              <h2 className="pg-h3">{guaranteeTitle(c.guarantee)}</h2>
              <T as="p" path="guarantee" value={c.guarantee} />
            </div>
          </div>
        </Sec>
      );

    case "price":
      return <Offer x={x} dark={s.variant === "dark"} />;

    case "faq":
      if (!c.faq.length) return null;
      return (
        <Sec type="faq">
          <Head eyebrow="Questions" title="Questions fréquentes" />
          <div className="pg-faq-list">
            {c.faq.map((f, i) => (
              <details key={i} className="pg-faq-item">
                <summary>
                  <T path={`faq.${i}.q`} value={f.q} />
                  <span className="pg-faq-chev"><Icon name="chevron" /></span>
                </summary>
                <T as="p" path={`faq.${i}.a`} value={f.a} />
              </details>
            ))}
          </div>
        </Sec>
      );

    case "ctaband":
      return (
        <section className="pg-sec pg-ctaband">
          <div className="pg-wrap">
            <div className="pg-cb">
              <h2 className="pg-h2">Prêt à commencer ?</h2>
              <T as="p" className="pg-cb-text" path="promise" value={c.promise} />
              <CtaButton c={c} cta={x.cta} product={product} />
              <p className="pg-cb-note"><Icon name="lock" /> {nbsp(formatXof(product.priceXof))} · paiement sécurisé · accès par e-mail</p>
            </div>
          </div>
        </section>
      );
  }
}

function factIcon(label: string): string {
  if (/rembours/.test(label)) return "shield";
  if (/seule fois/.test(label)) return "wallet";
  if (/programme/.test(label)) return "book";
  return "zap";
}

function guaranteeTitle(g: string): string {
  const d = g.match(/(\d{1,3})\s*jours?/i)?.[1];
  return d ? `Garantie ${d} jours` : "Ta garantie";
}

/** « Jour 1 : saisir une liste » devient une petite étiquette et un titre ; en édition, le texte reste entier. */
function ModuleText({ i, value }: { i: number; value: string }) {
  const ed = useContext(EditCtx);
  const [lead, rest] = ed ? ["", value] : splitModule(value);
  return (
    <span className="pg-module-txt">
      {lead && <small>{lead}</small>}
      <T path={`contents.${i}`} value={rest} />
    </span>
  );
}

function splitModule(t: string): [string, string] {
  const m = t.match(/^((?:Jour|Module|Partie|Leçon|Chapitre|Étape|Semaine)\s*\d+)\s*[:·–-]\s*(.+)$/i);
  return m ? [m[1], m[2].charAt(0).toUpperCase() + m[2].slice(1)] : ["", t];
}

function HOW(product: RenderProduct) {
  return [
    { t: "Tu cliques sur le bouton", d: "Tu indiques ton nom et ton e-mail." },
    { t: "Tu paies sur ton téléphone", d: "Wave, Orange Money, MTN, Moov ou carte bancaire." },
    { t: product.type === "course" ? "Tu reçois ton accès" : "Tu reçois ton lien", d: "Par e-mail, juste après le paiement." },
  ];
}

function Hero({ variant, x }: { variant: string; x: Ctx }) {
  const { c, product, design, cta } = x;
  const kind = product.type === "course" ? "Formation vidéo" : "Guide à télécharger";
  const centered = ["bold", "question", "banner", "stage"].includes(variant);
  const image = design.heroImage ?? null;
  const visual = (
    <div className="pg-hero-visual">
      {image ? (
        <div className="pg-hero-photo">
          <img src={image} alt="" decoding="async" />
          <span className="pg-hero-label"><Icon name={product.type === "course" ? "play" : "book"} />{product.title}</span>
        </div>
      ) : (
        <Cover product={product} />
      )}
    </div>
  );
  return (
    <header className={`pg-hero ${centered ? "pg-hero-center" : "pg-hero-split"}`}>
      <div className="pg-wrap pg-hero-grid">
        <div className="pg-hero-text">
          <p className="pg-chip">{kind}</p>
          <Headline value={c.headline} />
          <T as="p" className="pg-sub" path="subheadline" value={c.subheadline} />
          <div className="pg-hero-cta">
            <CtaButton c={c} cta={cta} product={product} />
            <p className="pg-hero-price">
              <b>{nbsp(formatXof(product.priceXof))}</b> en une fois · accès immédiat
            </p>
          </div>
          <PayLogos small />
        </div>
        {visual}
      </div>
    </header>
  );
}

function Offer({ x, dark }: { x: Ctx; dark: boolean }) {
  const { c, product, cta, checkout } = x;
  const days = c.guarantee.match(/(\d{1,3})\s*jours?/i)?.[1];
  const items = [
    product.type === "course"
      ? `La formation complète : ${c.contents.length} leçons`
      : `Le guide complet : ${c.contents.length} parties`,
    ...(c.bonus ? [`Bonus : ${c.bonus}`] : []),
    "Accès envoyé par e-mail, juste après le paiement",
    ...(days ? [`Garantie satisfait ou remboursé ${days} jours`] : []),
  ];
  return (
    <section className={`pg-sec pg-price${dark ? " pg-price-dark" : ""}`} id="pg-commande">
      <div className="pg-wrap">
        <Head eyebrow="L'offre" title="Tout ce que tu reçois" />
        <div className="pg-offer">
          <div className="pg-offer-top">
            <p className="pg-offer-name">{product.title}</p>
            <p className="pg-offer-price">{nbsp(formatXof(product.priceXof))}</p>
            <p className="pg-offer-once">Paiement unique, pas d'abonnement</p>
          </div>
          <ul className="pg-list pg-list-check pg-offer-list">
            {items.map((t, i) => (
              <li key={i}><span className="pg-li-ico"><Icon name="check" /></span><span>{t}</span></li>
            ))}
          </ul>
          <div className="pg-price-box">
            {checkout ?? <CtaButton c={c} cta={cta} product={product} />}
          </div>
          <PayLogos small />
        </div>
      </div>
    </section>
  );
}

const PAY_LOGOS = [
  { src: "/logos/paiement/wave.png", alt: "Wave" },
  { src: "/logos/paiement/orange-money.svg", alt: "Orange Money" },
  { src: "/logos/paiement/mtn.svg", alt: "MTN Mobile Money" },
  { src: "/logos/paiement/moov-africa.png", alt: "Moov Money" },
  { src: "/logos/paiement/visa.svg", alt: "Visa" },
  { src: "/logos/paiement/mastercard.svg", alt: "Mastercard" },
];

function PayLogos({ small }: { small?: boolean }) {
  return (
    <div className={`pg-pay-logos${small ? " pg-pay-sm" : ""}`}>
      {PAY_LOGOS.map((l) => (
        <span key={l.alt} className="pg-pay-logo"><img src={l.src} alt={l.alt} loading="lazy" decoding="async" /></span>
      ))}
    </div>
  );
}

/* Icônes au trait, une seule famille (24 × 24, trait de 2). */
const ICONS: Record<string, string[]> = {
  check: ["M20 6 9 17l-5-5"],
  x: ["M18 6 6 18", "M6 6l12 12"],
  arrow: ["M5 12h14", "M13 6l6 6-6 6"],
  chevron: ["m6 9 6 6 6-6"],
  gift: ["M20 12v9H4v-9", "M2 7h20v5H2z", "M12 21V7", "M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z", "M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"],
  shield: ["M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z", "m9 12 2 2 4-4"],
  lock: ["M5 11h14v10H5z", "M8 11V7a4 4 0 0 1 8 0v4"],
  zap: ["M13 2 3 14h9l-1 8 10-12h-9l1-8z"],
  wallet: ["M3 7a2 2 0 0 1 2-2h14v4", "M3 7v11a2 2 0 0 0 2 2h16V9H5a2 2 0 0 1-2-2z", "M17 14h.01"],
  book: ["M4 19.5A2.5 2.5 0 0 1 6.5 17H20V2H6.5A2.5 2.5 0 0 0 4 4.5v15z", "M20 17v5H6.5a2.5 2.5 0 0 1 0-5"],
  play: ["M7 4l13 8-13 8V4z"],
};

function Icon({ name }: { name: string }) {
  return (
    <svg className="pg-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {(ICONS[name] ?? ICONS.check).map((d, i) => <path key={i} d={d} />)}
    </svg>
  );
}

/** Grand titre : la fin est mise en valeur (couleur, italique ou surligneur) selon le thème. */
function Headline({ value }: { value: string }) {
  const ed = useContext(EditCtx);
  if (ed) return <T as="h1" className="pg-h1" path="headline" value={value} />;
  const [lead, accent] = splitAccent(value);
  return (
    <h1 className="pg-h1">
      {lead}
      {accent && (
        <>
          {" "}
          <em className="pg-accent-words">{accent}</em>
        </>
      )}
    </h1>
  );
}

/** Visuel du produit dessiné en CSS : couverture de guide ou vignette de formation. */
export function Cover({ product }: { product: RenderProduct }) {
  if (product.type === "course") {
    return (
      <div className="pg-video" role="img" aria-label={`Aperçu de la formation « ${product.title} »`}>
        <span className="pg-video-play"><Icon name="play" /></span>
        <span className="pg-video-title">{product.title}</span>
        <span className="pg-video-bar"><span /></span>
      </div>
    );
  }
  return (
    <div className="pg-cover" role="img" aria-label={`Couverture du guide « ${product.title} »`}>
      <div className="pg-cover-page" aria-hidden="true" />
      <div className="pg-cover-face">
        <span className="pg-cover-kicker">Guide pratique</span>
        <span className="pg-cover-title">{product.title}</span>
        <span className="pg-cover-foot">PDF · exercices inclus</span>
      </div>
    </div>
  );
}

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
