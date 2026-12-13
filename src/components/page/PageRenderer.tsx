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
      className={`pg pg-${theme.id} pg-pattern-${theme.pattern} pg-accent-${theme.accentWords ?? "none"}${theme.pill ? " pg-pill" : ""}${theme.dark ? " pg-dark" : ""}`}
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
      return <Hero variant={s.variant} c={c} product={product} image={design.heroImage ?? null} cta={cta} />;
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
        <section className={`pg-sec pg-contents pg-contents-${s.variant}`}>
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
