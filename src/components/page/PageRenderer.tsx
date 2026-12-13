"use client";
// Affiche une page de vente à partir de son contenu (textes) et de son design (modèle, thème, sections).
// Le même composant sert à la page publique, aux aperçus téléphone et à l'éditeur visuel (mode édition).

import { createContext, createElement, useContext, type CSSProperties, type ReactNode } from "react";
import { formatXof } from "@/lib/core/money.ts";
import type { SalesPageContent } from "@/lib/core/salespage.ts";
import { splitAccent } from "@/lib/core/pagetext.ts";
import { ArrowRight, CaretDown, Check, FilePdf, LockSimple, PlayCircle, ShieldCheck, X } from "@phosphor-icons/react";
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
   Page de produit (guide ou formation), pensée téléphone d'abord.
   Sur téléphone, la page reste courte : héros, un seul bloc « pourquoi »,
   le contenu, l'offre, trois questions. Les blocs en plus (deuxième
   argument, promesse, garantie détaillée, dernier appel) ne s'affichent
   qu'à partir de 760 px de large.
   ------------------------------------------------------------------ */

/** Blocs « pourquoi acheter » : un seul sur téléphone, le premier de la recette. */
const STORY: ReadonlySet<SectionType> = new Set(["problem", "benefits", "beforeAfter", "objections"]);
/** Blocs réservés aux grands écrans. */
const WIDE: ReadonlySet<SectionType> = new Set(["promise", "guarantee", "ctaband"]);
/** Blocs repris ailleurs (faits dans le héros, déroulé et bonus dans l'offre) : plus affichés seuls. */
const FOLDED: ReadonlySet<SectionType> = new Set(["facts", "pay", "how", "bonus"]);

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
  const visible = design.sections.filter((s) => (!s.hidden || edit) && !FOLDED.has(s.type));
  const firstStory = visible.find((s) => STORY.has(s.type))?.type;
  const cta = () => onCta?.();
  const ctx: Ctx = { c: content, product, design, cta, checkout };

  const page = (
    <div
      className={`pg pg-${theme.id} pg-head-${theme.headFont} pg-accent-${theme.accentWords ?? "none"}${theme.dark ? " pg-dark" : ""}`}
      style={style}
    >
      {notice}
      {visible.map((s) => {
        const wide = WIDE.has(s.type) || (STORY.has(s.type) && s.type !== firstStory);
        return (
          <Section key={s.type} spec={s} edit={edit}>
            {renderSection(s, { ...ctx, wide })}
          </Section>
        );
      })}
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
  wide?: boolean;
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

function Sec({ type, wide, children, id, dark }: { type: string; wide?: boolean; children: ReactNode; id?: string; dark?: boolean }) {
  return (
    <section className={`pg-sec pg-${type}${wide ? " pg-wide-only" : ""}${dark ? " pg-sec-dark" : ""}`} id={id}>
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

const ICO = { "aria-hidden": true, focusable: "false" } as const;

function CtaButton({ c, cta }: { c: SalesPageContent; cta: () => void }) {
  return (
    <button type="button" className="pg-btn pg-btn-lg" onClick={cta}>
      <T path="cta" value={c.cta} />
      <ArrowRight {...ICO} className="pg-ico" weight="bold" />
    </button>
  );
}

function renderSection(s: SectionSpec, x: Ctx): ReactNode {
  const { c, product, wide } = x;
  switch (s.type) {
    case "hero":
      return <Hero variant={s.variant} x={x} />;

    case "problem":
      if (!c.problem.length) return null;
      return (
        <Sec type="problem" wide={wide}>
          <Head eyebrow="Le problème" title="Tu te reconnais ?" />
          <ul className="pg-list pg-list-x">
            {c.problem.map((p, i) => (
              <li key={i}>
                <X {...ICO} className="pg-li-ico" weight="bold" />
                <T path={`problem.${i}`} value={p} />
              </li>
            ))}
          </ul>
        </Sec>
      );

    case "benefits":
      if (!c.benefits.length) return null;
      return (
        <Sec type="benefits" wide={wide}>
          <Head eyebrow="Ce que ça change" title="Ce que tu y gagnes" />
          <ul className="pg-list pg-list-check">
            {c.benefits.map((b, i) => (
              <li key={i}>
                <Check {...ICO} className="pg-li-ico" weight="bold" />
                <T path={`benefits.${i}`} value={b} />
              </li>
            ))}
          </ul>
        </Sec>
      );

    case "beforeAfter": {
      const before = c.before?.length ? c.before : c.problem.slice(0, 3);
      const after = c.after?.length ? c.after : c.benefits.slice(0, 3);
      const bp = c.before?.length ? "before" : "problem";
      const ap = c.after?.length ? "after" : "benefits";
      return (
        <Sec type="beforeAfter" wide={wide}>
          <Head eyebrow="Ce qui change" title={product.type === "course" ? "Avant, et après la formation" : "Avant, et après le guide"} />
          <div className="pg-ba">
            <div className="pg-ba-col">
              <p className="pg-ba-label">Avant</p>
              <ul className="pg-list pg-list-x">
                {before.map((t, i) => (
                  <li key={i}><X {...ICO} className="pg-li-ico" weight="bold" /><T path={`${bp}.${i}`} value={t} /></li>
                ))}
              </ul>
            </div>
            <div className="pg-ba-col pg-ba-after">
              <p className="pg-ba-label">Après</p>
              <ul className="pg-list pg-list-check">
                {after.map((t, i) => (
                  <li key={i}><Check {...ICO} className="pg-li-ico" weight="bold" /><T path={`${ap}.${i}`} value={t} /></li>
                ))}
              </ul>
            </div>
          </div>
        </Sec>
      );
    }

    case "objections": {
      const items = c.objections?.length ? c.objections : c.faq;
      const base = c.objections?.length ? "objections" : "faq";
      if (!items.length) return null;
      return (
        <Sec type="objections" wide={wide}>
          <Head eyebrow="Tes doutes" title="Tu hésites encore ?" />
          <dl className="pg-qa">
            {items.slice(0, 4).map((o, i) => (
              <div key={i} className="pg-qa-item">
                <T as="dt" path={`${base}.${i}.q`} value={o.q} />
                <T as="dd" path={`${base}.${i}.a`} value={o.a} />
              </div>
            ))}
          </dl>
        </Sec>
      );
    }

    case "promise":
      return (
        <Sec type="promise" wide={wide}>
          <p className="pg-eyebrow">{product.type === "course" ? "La formation" : "Le guide"}</p>
          <T as="p" className="pg-promise-text" path="promise" value={c.promise} />
        </Sec>
      );

    case "contents":
      if (!c.contents.length) return null;
      return (
        <Sec type="contents" id="pg-contenu">
          <Head
            eyebrow={product.type === "course" ? "Le programme" : "Le contenu"}
            title={product.type === "course" ? "Ce que tu vas apprendre" : "Ce que tu reçois"}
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

    case "guarantee":
      if (!c.guarantee) return null;
      return (
        <Sec type="guarantee" wide={wide}>
          <div className="pg-guarantee-row">
            <ShieldCheck {...ICO} className="pg-guarantee-ico" weight="duotone" />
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
          <Head eyebrow="Questions" title="Avant de commander" />
          <div className="pg-faq-list">
            {c.faq.slice(0, 5).map((f, i) => (
              <details key={i} className="pg-faq-item">
                <summary>
                  <T path={`faq.${i}.q`} value={f.q} />
                  <CaretDown {...ICO} className="pg-faq-chev" weight="bold" />
                </summary>
                <T as="p" path={`faq.${i}.a`} value={f.a} />
              </details>
            ))}
          </div>
        </Sec>
      );

    case "ctaband":
      return (
        <Sec type="ctaband" wide={wide}>
          <div className="pg-cb">
            <h2 className="pg-h2">{product.title}</h2>
            <p className="pg-cb-price">{nbsp(formatXof(product.priceXof))} · paiement unique</p>
            <CtaButton c={c} cta={x.cta} />
          </div>
        </Sec>
      );

    default:
      return null;
  }
}

function guaranteeTitle(g: string): string {
  const d = g.match(/(\d{1,3})\s*jours?/i)?.[1];
  return d ? `Satisfait ou remboursé ${d} jours` : "Ta garantie";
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

function Hero({ variant, x }: { variant: string; x: Ctx }) {
  const { c, product, design, cta } = x;
  const centered = ["bold", "question", "banner", "stage"].includes(variant);
  const image = design.heroImage ?? null;
  const n = c.contents.length;
  const kind = product.type === "course" ? "Formation vidéo" : "Guide PDF";
  const parts = n ? ` · ${n} ${product.type === "course" ? "leçons" : "parties"}` : "";
  const KindIcon = product.type === "course" ? PlayCircle : FilePdf;
  return (
    <header className={`pg-hero ${centered ? "pg-hero-center" : "pg-hero-split"}`}>
      <div className="pg-wrap pg-hero-grid">
        <p className="pg-kicker"><KindIcon {...ICO} className="pg-ico" weight="duotone" />{kind}{parts}</p>
        <Headline value={c.headline} />
        <T as="p" className="pg-sub" path="subheadline" value={c.subheadline} />
        <div className="pg-hero-visual">
          {image ? (
            <figure className="pg-hero-photo"><img src={image} alt="" decoding="async" /></figure>
          ) : (
            <Cover product={product} />
          )}
        </div>
        <div className="pg-hero-cta">
          <CtaButton c={c} cta={cta} />
          <p className="pg-hero-meta">
            <b>{nbsp(formatXof(product.priceXof))}</b>
            <span>Paiement unique · accès immédiat</span>
          </p>
        </div>
      </div>
    </header>
  );
}

function Offer({ x, dark }: { x: Ctx; dark: boolean }) {
  const { c, product, cta, checkout } = x;
  const days = c.guarantee.match(/(\d{1,3})\s*jours?/i)?.[1];
  const items = [
    product.type === "course"
      ? `La formation complète, ${c.contents.length} leçons`
      : `Le guide complet, ${c.contents.length} parties`,
    ...(c.bonus ? [`En bonus : ${lowerFirst(c.bonus)}`] : []),
    product.type === "course" ? "Ton accès envoyé par e-mail après le paiement" : "Ton lien de téléchargement envoyé par e-mail",
  ];
  return (
    <Sec type="price" id="pg-commande" dark={dark}>
      <div className="pg-offer">
        <div className="pg-offer-top">
          <p className="pg-offer-name">{product.title}</p>
          <p className="pg-offer-price">{nbsp(formatXof(product.priceXof))}</p>
          <p className="pg-offer-once">Paiement unique, sans abonnement</p>
        </div>
        <ul className="pg-list pg-list-check pg-offer-list">
          {items.map((t, i) => (
            <li key={i}><Check {...ICO} className="pg-li-ico" weight="bold" /><span>{t}</span></li>
          ))}
        </ul>
        <div className="pg-price-box">{checkout ?? <CtaButton c={c} cta={cta} />}</div>
        <p className="pg-offer-note"><LockSimple {...ICO} className="pg-ico" weight="bold" />Wave, Orange Money, MTN, Moov ou carte bancaire</p>
        <PayLogos />
        {days && (
          <p className="pg-offer-guarantee">
            <ShieldCheck {...ICO} className="pg-ico" weight="duotone" />
            <span><b>Satisfait ou remboursé {days} jours.</b> Un message suffit.</span>
          </p>
        )}
      </div>
    </Sec>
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

/** Grand titre : la fin est mise en valeur (italique à empattement ou couleur) selon le thème. */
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

/** Visuel du produit quand le vendeur n'a pas mis d'image : couverture de guide ou écran de formation. */
export function Cover({ product }: { product: RenderProduct }) {
  if (product.type === "course") {
    return (
      <div className="pg-stage">
        <div className="pg-video" role="img" aria-label={`Aperçu de la formation « ${product.title} »`}>
          <PlayCircle {...ICO} className="pg-video-play" weight="fill" />
          <span className="pg-video-title">{product.title}</span>
          <span className="pg-video-bar"><span /></span>
        </div>
      </div>
    );
  }
  return (
    <div className="pg-stage">
      <div className="pg-cover" role="img" aria-label={`Couverture du guide « ${product.title} »`}>
        <span className="pg-cover-kicker">Guide pratique</span>
        <span className="pg-cover-title">{product.title}</span>
        <span className="pg-cover-foot">PDF</span>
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
