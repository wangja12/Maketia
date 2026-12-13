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

  const page = (
    <div
      className={`pg pg-${theme.id} pg-pattern-${theme.pattern} pg-accent-${theme.accentWords ?? "none"}${theme.pill ? " pg-pill" : ""}${theme.dark ? " pg-dark" : ""}${theme.cards ? " pg-cards" : ""}`}
      style={style}
    >
      {notice}
      {visible.map((s) => (
        <Section key={s.type} spec={s} edit={edit}>
          {renderSection(s, content, product, design, cta, checkout)}
        </Section>
      ))}
      <div className="pg-sticky">
        <button type="button" className="pg-btn" onClick={cta}>
          {content.cta} · <span className="pg-nowrap">{formatXof(product.priceXof)}</span>
        </button>
      </div>
    </div>
  );
  return edit ? <EditCtx.Provider value={edit}>{page}</EditCtx.Provider> : page;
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

function renderSection(
  s: SectionSpec,
  c: SalesPageContent,
  product: RenderProduct,
  design: PageDesign,
  cta: () => void,
  checkout?: ReactNode,
): ReactNode {
  switch (s.type) {
    case "hero":
      if (s.variant === "portrait") return <HeroPortrait c={c} product={product} image={design.heroImage ?? null} cta={cta} />;
      if (s.variant === "stage") return <HeroStage c={c} product={product} image={design.heroImage ?? null} cta={cta} />;
      return <Hero variant={s.variant} c={c} product={product} image={design.heroImage ?? null} cta={cta} />;
    case "pay":
      return <PayStrip />;
    case "how":
      return <HowItWorks product={product} />;
    case "ctaband":
      return <CtaBand c={c} product={product} image={design.heroImage ?? null} cta={cta} />;
    case "facts": {
      const items = keyFacts(c, product);
      if (items.length < 2) return null;
      return (
        <section className={`pg-sec pg-facts pg-facts-${s.variant}`} aria-label="L'essentiel en bref">
          {items.map((f, i) => (
            <div key={i} className="pg-fact">
              <span className="pg-fact-big">{f.big}</span>
              <span className="pg-fact-label">{f.label}</span>
            </div>
          ))}
        </section>
      );
    }
    case "problem":
      if (!c.problem.length) return null;
      return (
        <section className={`pg-sec pg-problem pg-problem-${s.variant}`}>
          <h2 className="pg-h2">Tu te reconnais ?</h2>
          <div className="pg-problem-items">
            {c.problem.map((p, i) => (
              <div key={i} className="pg-problem-item">
                <span className="pg-x" aria-hidden>✕</span>
                <T path={`problem.${i}`} value={p} />
              </div>
            ))}
          </div>
        </section>
      );
    case "promise":
      return (
        <section className={`pg-sec pg-promise pg-promise-${s.variant}`}>
          {s.variant === "quote" && <span className="pg-quote-mark" aria-hidden>“</span>}
          <T as="p" path="promise" value={c.promise} />
        </section>
      );
    case "beforeAfter": {
      const before = c.before?.length ? c.before : c.problem.slice(0, 3);
      const after = c.after?.length ? c.after : c.benefits.slice(0, 3);
      const bp = c.before?.length ? "before" : "problem";
      const ap = c.after?.length ? "after" : "benefits";
      return (
        <section className="pg-sec pg-ba">
          <div className="pg-ba-col pg-ba-before">
            <p className="pg-eyebrow">Avant</p>
            {before.map((t, i) => <T key={i} as="p" path={`${bp}.${i}`} value={t} />)}
          </div>
          <div className="pg-ba-arrow" aria-hidden>→</div>
          <div className="pg-ba-col pg-ba-after">
            <p className="pg-eyebrow">Après</p>
            {after.map((t, i) => <T key={i} as="p" path={`${ap}.${i}`} value={t} />)}
          </div>
        </section>
      );
    }
    case "benefits":
      return (
        <section className={`pg-sec pg-benefits pg-benefits-${s.variant}`}>
          <h2 className="pg-h2">Ce que tu y gagnes</h2>
          <div className="pg-benefit-items">
            {c.benefits.map((b, i) => (
              <div key={i} className="pg-benefit">
                <span className="pg-tick" aria-hidden>{s.variant === "grid" ? String(i + 1).padStart(2, "0") : "✓"}</span>
                <T path={`benefits.${i}`} value={b} />
              </div>
            ))}
          </div>
        </section>
      );
    case "contents":
      if (!c.contents.length) return null;
      return (
        <section className={`pg-sec pg-contents pg-contents-${s.variant}`} id="pg-contenu">
          <h2 className="pg-h2">{product.type === "course" ? "Le programme" : "Ce que tu reçois"}</h2>
          <ol className="pg-content-items">
            {c.contents.map((b, i) => (
              <li key={i}>
                <span className="pg-step">{s.variant === "steps" ? i + 1 : "▸"}</span>
                <T path={`contents.${i}`} value={b} />
              </li>
            ))}
          </ol>
        </section>
      );
    case "objections": {
      const items = c.objections?.length ? c.objections : c.faq;
      const base = c.objections?.length ? "objections" : "faq";
      return (
        <section className="pg-sec pg-objections">
          <h2 className="pg-h2">Tu hésites encore ?</h2>
          <div className="pg-obj-items">
            {items.map((o, i) => (
              <div key={i} className="pg-obj">
                <T as="p" className="pg-obj-q" path={`${base}.${i}.q`} value={o.q} />
                <T as="p" className="pg-obj-a" path={`${base}.${i}.a`} value={o.a} />
              </div>
            ))}
          </div>
        </section>
      );
    }
    case "bonus":
      if (!c.bonus) return null;
      return (
        <section className="pg-sec pg-bonus">
          <span className="pg-bonus-tag">Bonus offert</span>
          <T as="p" path="bonus" value={c.bonus} />
        </section>
      );
    case "guarantee":
      if (!c.guarantee) return null;
      return (
        <section className={`pg-sec pg-guarantee pg-guarantee-${s.variant}`}>
          <div className="pg-seal" aria-hidden>
            <span>Garantie</span>
          </div>
          <T as="p" path="guarantee" value={c.guarantee} />
        </section>
      );
    case "price":
      if (s.variant === "dark") return <PriceDark c={c} product={product} cta={cta} checkout={checkout} />;
      return (
        <section className="pg-sec pg-price" id="pg-commande">
          <div className="pg-price-box">
            <p className="pg-eyebrow">{product.type === "course" ? "Formation vidéo" : "Accès immédiat"}</p>
            <h2 className="pg-h2">{product.title}</h2>
            <p className="pg-price-amount">{formatXof(product.priceXof)}</p>
            {checkout ?? (
              <button type="button" className="pg-btn pg-btn-lg" onClick={cta}>
                <T path="cta" value={c.cta} />
              </button>
            )}
          </div>
        </section>
      );
    case "faq":
      if (!c.faq.length) return null;
      return (
        <section className="pg-sec pg-faq">
          <h2 className="pg-h2">Questions fréquentes</h2>
          {c.faq.map((f, i) => (
            <details key={i} className="pg-faq-item">
              <summary>
                <T path={`faq.${i}.q`} value={f.q} />
              </summary>
              <T as="p" path={`faq.${i}.a`} value={f.a} />
            </details>
          ))}
        </section>
      );
  }
}

function Hero({ variant, c, product, image, cta }: { variant: string; c: SalesPageContent; product: RenderProduct; image: string | null; cta: () => void }) {
  const kind = product.type === "course" ? "Formation vidéo" : "Guide à télécharger";
  const button = (
    <button type="button" className="pg-btn pg-btn-lg" onClick={cta}>
      <T path="cta" value={c.cta} />
    </button>
  );
  const visual = image ? <img className="pg-hero-img" src={image} alt={product.title} decoding="async" /> : <Cover product={product} />;
  const withVisual = variant === "split" || variant === "mockup" || variant === "spotlight" || variant === "sky" || variant === "word";
  return (
    <header className={`pg-hero pg-hero-${variant}`}>
      {variant === "question" && <span className="pg-qmark" aria-hidden>?</span>}
      {variant === "word" && <span className="pg-bigword" aria-hidden>{bigWord(product.title)}</span>}
      <div className="pg-hero-text">
        <p className="pg-chip">{kind} · {formatXof(product.priceXof)}</p>
        <Headline value={c.headline} />
        <T as="p" className="pg-sub" path="subheadline" value={c.subheadline} />
        {button}
        <p className="pg-trust">Paiement Mobile Money ou carte · accès immédiat</p>
      </div>
      {withVisual && (
        <div className="pg-hero-visual">
          {visual}
          {variant === "spotlight" && (
            <>
              <span className="pg-float pg-float-a" aria-hidden>Accès immédiat</span>
              <span className="pg-float pg-float-b" aria-hidden>Wave · Orange · MTN · Moov</span>
            </>
          )}
          {variant === "sky" && c.contents.length > 1 && (
            <div className="pg-sky-cards" aria-hidden>
              {c.contents.slice(0, 2).map((t, i) => (
                <span key={i} className="pg-sky-card">
                  <b>{String(i + 1).padStart(2, "0")}</b>
                  {shortLine(t)}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </header>
  );
}


/* ---------- Modèles « studio photo » ---------- */

const ICONS: Record<string, string> = {
  bolt: "M13 2 4 14h7l-1 8 9-12h-7l1-8z",
  shield: "M12 3 5 6v6c0 4.4 3 7.9 7 9 4-1.1 7-4.6 7-9V6l-7-3zm-1.2 12.6-3.3-3.3 1.4-1.4 1.9 1.9 4.6-4.6 1.4 1.4-6 6z",
  wallet: "M3 7a2 2 0 0 1 2-2h13v3H5v11h15v-3h-5a3 3 0 0 1 0-6h6v11H5a2 2 0 0 1-2-2V7zm12 6a1 1 0 0 0 0 2h5v-2h-5z",
  list: "M4 6h2v2H4V6zm4 0h12v2H8V6zm-4 5h2v2H4v-2zm4 0h12v2H8v-2zm-4 5h2v2H4v-2zm4 0h12v2H8v-2z",
  click: "M9 3h2v4H9V3zm-5 6h4v2H4V9zm2.2-4.6 1.4-1.4 2.8 2.8L9 7.2 6.2 4.4zM11 10l9 3.5-3.6 1.4 3.3 3.3-1.6 1.6-3.3-3.3L13.4 20 11 10z",
  phone: "M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm0 3v13h8V5H8zm3 14v1h2v-1h-2z",
  mail: "M3 5h18v14H3V5zm2 2v.5l7 4.5 7-4.5V7H5zm14 2.8-7 4.5-7-4.5V17h14V9.8z",
  flag: "M5 3h2v18H5V3zm3 1h11l-2.5 4L19 12H8V4z",
  play: "M8 5v14l11-7L8 5z",
};

function Icon({ name }: { name: string }) {
  return (
    <svg className="pg-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={ICONS[name] ?? ICONS.bolt} fill="currentColor" />
    </svg>
  );
}

/** Badges posés autour de la photo : uniquement des faits tirés du produit. */
function factBadges(c: SalesPageContent, product: RenderProduct): { icon: string; big: string; label: string }[] {
  const facts = keyFacts(c, product);
  const icon = (label: string) => (/rembours/.test(label) ? "shield" : /seule fois/.test(label) ? "wallet" : /programme/.test(label) ? "list" : "bolt");
  const order = ["accès", "rembours", "programme", "seule fois"];
  return facts
    .filter((f) => f.big !== "+1")
    .sort((a, b) => order.findIndex((k) => a.label.includes(k)) - order.findIndex((k) => b.label.includes(k)))
    .slice(0, 3)
    .map((f) => ({ icon: icon(f.label), big: f.big, label: f.label }));
}

function HeroPortrait({ c, product, image, cta }: { c: SalesPageContent; product: RenderProduct; image: string | null; cta: () => void }) {
  const kind = product.type === "course" ? "Formation vidéo" : "Guide à télécharger";
  const badges = factBadges(c, product);
  return (
    <header className="pg-hero pg-hero-portrait">
      <div className="pg-hero-text">
        <p className="pg-chip">{kind}</p>
        <Headline value={c.headline} />
        <T as="p" className="pg-sub" path="subheadline" value={c.subheadline} />
        <div className="pg-hero-actions">
          <button type="button" className="pg-btn pg-btn-lg" onClick={cta}>
            <T path="cta" value={c.cta} />
          </button>
          {c.contents.length > 0 && (
            <a className="pg-link" href="#pg-contenu">Voir le contenu</a>
          )}
        </div>
        <p className="pg-trust"><b className="pg-nowrap">{formatXof(product.priceXof)}</b> en une fois · Mobile Money ou carte</p>
      </div>
      <div className="pg-portrait">
        <div className="pg-portrait-shape" aria-hidden="true" />
        <div className="pg-portrait-frame">
          {image ? <img className="pg-portrait-img" src={image} alt="" decoding="async" /> : <div className="pg-portrait-cover"><Cover product={product} /></div>}
        </div>
        {badges.map((b, i) => (
          <div key={i} className={`pg-badge pg-badge-${i + 1}`}>
            <span className="pg-badge-ico"><Icon name={b.icon} /></span>
            <span className="pg-badge-txt"><b>{b.big}</b><small>{b.label}</small></span>
          </div>
        ))}
      </div>
    </header>
  );
}

function HeroStage({ c, product, image, cta }: { c: SalesPageContent; product: RenderProduct; image: string | null; cta: () => void }) {
  const kind = product.type === "course" ? "Formation vidéo" : "Guide à télécharger";
  const facts = keyFacts(c, product).filter((f) => f.big !== "+1");
  return (
    <header className="pg-hero pg-hero-stage">
      <div className="pg-hero-text">
        <p className="pg-chip">{kind}</p>
        <Headline value={c.headline} />
        <T as="p" className="pg-sub" path="subheadline" value={c.subheadline} />
      </div>
      <div className="pg-stage">
        <span className="pg-stage-tab" aria-hidden="true">Accès immédiat</span>
        <div className="pg-stage-frame">
          {image ? <img className="pg-stage-img" src={image} alt="" decoding="async" /> : <div className="pg-stage-cover"><Cover product={product} /></div>}
          <div className="pg-stage-over">
            <span className="pg-stage-title">{product.title}</span>
            <span className="pg-stage-pill"><Icon name={product.type === "course" ? "play" : "bolt"} />{product.type === "course" ? "Formation vidéo" : "PDF + exercices"}</span>
          </div>
        </div>
      </div>
      <div className="pg-stage-cta">
        <button type="button" className="pg-btn pg-btn-lg" onClick={cta}>
          <T path="cta" value={c.cta} />
        </button>
        <p className="pg-trust">{facts.map((f) => `${f.big} ${f.label}`).slice(0, 3).join(" · ")}</p>
      </div>
    </header>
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

function PayStrip() {
  return (
    <section className="pg-sec pg-pay" aria-label="Moyens de paiement acceptés">
      <p className="pg-pay-title">Paie comme tu veux</p>
      <div className="pg-pay-logos">
        {PAY_LOGOS.map((l) => (
          <span key={l.alt} className="pg-pay-logo"><img src={l.src} alt={l.alt} loading="lazy" decoding="async" /></span>
        ))}
      </div>
    </section>
  );
}

function HowItWorks({ product }: { product: RenderProduct }) {
  const steps = [
    { icon: "click", t: "Tu cliques sur le bouton", d: "Tu indiques ton nom, ton e-mail et ton numéro." },
    { icon: "phone", t: "Tu paies sur ton téléphone", d: "Wave, Orange Money, MTN, Moov ou carte bancaire." },
    { icon: "mail", t: product.type === "course" ? "Tu reçois ton accès" : "Tu reçois ton lien", d: "Par e-mail, juste après le paiement." },
    { icon: "flag", t: "Tu avances à ton rythme", d: product.type === "course" ? "Sur téléphone ou ordinateur, quand tu veux." : "Le fichier reste à toi, sur tous tes appareils." },
  ];
  return (
    <section className="pg-sec pg-how">
      <h2 className="pg-h2">Comment ça marche</h2>
      <ol className="pg-how-steps">
        {steps.map((s, i) => (
          <li key={i} className="pg-how-step">
            <span className="pg-how-ico"><Icon name={s.icon} /></span>
            <b>{s.t}</b>
            <span>{s.d}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function PriceDark({ c, product, cta, checkout }: { c: SalesPageContent; product: RenderProduct; cta: () => void; checkout?: ReactNode }) {
  const shown = c.contents.slice(0, 4);
  const rest = c.contents.length - shown.length;
  const days = c.guarantee.match(/(\d{1,3})\s*jours?/i)?.[1];
  return (
    <section className="pg-sec pg-price pg-price-dark" id="pg-commande">
      <div className="pg-pd">
        <p className="pg-pd-eyebrow">Le prix, sans surprise</p>
        <h2 className="pg-h2">{product.title}</h2>
        <div className="pg-pd-card">
          <div className="pg-pd-top">
            <span className="pg-pd-amount">{formatXof(product.priceXof)}</span>
            <span className="pg-pd-once">en une seule fois</span>
          </div>
          {shown.length > 0 && (
            <ul className="pg-pd-list">
              {shown.map((t, i) => <li key={i}>{t}</li>)}
              {rest > 0 && <li>Et {rest} autre{rest > 1 ? "s" : ""} partie{rest > 1 ? "s" : ""}</li>}
              {c.bonus && <li className="pg-pd-bonus">Bonus : {c.bonus}</li>}
            </ul>
          )}
          {checkout ?? (
            <button type="button" className="pg-btn pg-btn-lg" onClick={cta}>
              <T path="cta" value={c.cta} />
            </button>
          )}
          <p className="pg-pd-foot">
            {days ? `Remboursé sous ${days} jours si ça ne te va pas · ` : ""}Accès envoyé par e-mail
          </p>
        </div>
      </div>
    </section>
  );
}

function CtaBand({ c, product, image, cta }: { c: SalesPageContent; product: RenderProduct; image: string | null; cta: () => void }) {
  return (
    <section className="pg-sec pg-ctaband">
      <div className="pg-cb">
        <div className="pg-cb-text">
          <h2 className="pg-h2">Prêt à commencer ?</h2>
          <p>{c.promise}</p>
          <button type="button" className="pg-btn pg-btn-lg" onClick={cta}>
            {c.cta} · <span className="pg-nowrap">{formatXof(product.priceXof)}</span>
          </button>
        </div>
        <div className="pg-cb-visual" aria-hidden="true">
          {image ? <img src={image} alt="" loading="lazy" decoding="async" /> : <Cover product={product} />}
        </div>
      </div>
    </section>
  );
}

/** Grand titre : la fin est mise en valeur (italique à empattement ou surligneur) selon le thème. */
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

/** Mot du titre affiché en très grand derrière la couverture (modèle « word »). */
function bigWord(title: string): string {
  const skip = new Set(["le", "la", "les", "un", "une", "des", "du", "de", "mon", "ma", "mes", "ton", "ta", "tes", "l", "d"]);
  const w = title.split(/[\s'’]+/).find((x) => x.length > 2 && !skip.has(x.toLowerCase())) ?? title;
  return w.toLowerCase().slice(0, 12);
}

function shortLine(t: string): string {
  const after = t.includes(" : ") ? t.split(" : ").slice(1).join(" : ") : t;
  return after.length > 42 ? after.slice(0, 40).trimEnd() + "…" : after;
}

/** Couverture dessinée en CSS : livre pour un fichier, écran vidéo pour une formation. */
export function Cover({ product }: { product: RenderProduct }) {
  if (product.type === "course") {
    return (
      <div className="pg-video" role="img" aria-label={`Aperçu de la formation « ${product.title} »`}>
        <div className="pg-video-screen">
          <span className="pg-play" aria-hidden>▶</span>
          <span className="pg-video-title">{product.title}</span>
        </div>
        <div className="pg-video-bar"><span /></div>
      </div>
    );
  }
  return (
    <div className="pg-book" role="img" aria-label={`Couverture du guide « ${product.title} »`}>
      <div className="pg-book-spine" />
      <div className="pg-book-face">
        <span className="pg-book-kicker">Guide</span>
        <span className="pg-book-title">{product.title}</span>
        <span className="pg-book-line" />
      </div>
    </div>
  );
}

/** Change un texte du contenu à partir de son chemin (par exemple « faq.2.q »). */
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
