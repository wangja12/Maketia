"use client";
import { Turnstile, TURNSTILE_SITE_KEY } from "./Turnstile.tsx";
import { DemoVisit, OrderFile } from "./MadeToOrder.tsx";
import { PromoBanner } from "./PromoBanner.tsx";
import type { Banner, CheckoutField } from "@/lib/core/selling.ts";
import { LOGOS } from "./PaymentLogos.tsx";
import { PAY_METHODS, needsPhone, payMethodLabel, type PayMethodId } from "@/lib/core/pay-methods.ts";
import { ExitOffer, type ExitOfferData } from "./ExitOffer.tsx";
import { AiChat } from "./AiChat.tsx";
import { AdPixels, adContextForCheckout, adTrack } from "./AdPixels.tsx";
import type { AdIds } from "@/lib/core/adtracking.ts";
import { useEffect, useMemo, useRef, useState } from "react";
import { pickVariant } from "@/lib/core/abtest.ts";
import { formatXof } from "@/lib/core/money.ts";
import type { Angle, SalesPageContent } from "@/lib/core/salespage.ts";
import { defaultDesign, parseDesign, type PageDesign } from "@/lib/core/design.ts";
import { PageRenderer, type RenderProduct } from "./page/PageRenderer.tsx";
import { measureRefused } from "./ConsentBanner.tsx";
import { Honeypot } from "./Honeypot.tsx";

export interface PublicVariant {
  id: string;
  label: string;
  status: "active" | "paused" | "winner";
  weight: number;
  angle: Angle;
  content: SalesPageContent;
  design: PageDesign | null;
  /** Page en code libre écrite par l'IA du créateur, ou null. */
  codeHtml?: string | null;
  /** Texte écrit par une IA (Maketia ou celle du créateur) : mention discrète sous la page. */
  aiWritten?: boolean;
}

export interface PublicProduct extends RenderProduct {
  id: string;
  bump: { title: string; description: string | null; priceXof: number } | null;
  /** Ce que l'acheteur donne au paiement : prénom à écrire dans le livre, fichier pour un produit fait sur commande. */
  ask?: { nameLabel: string | null; file: { label: string; kind: "visit_video" | "images" } | null } | null;
  banner?: Banner | null;
  /** Assistant IA activé par le créateur, avec le lien WhatsApp du créateur pour passer la main. */
  assistant?: { whatsappHref: string | null } | null;
  /** Places restantes quand le créateur limite les ventes. */
  spotsLeft?: number | null;
  /** Vrai nombre de ventes, arrondi ou exact selon le choix du créateur. */
  salesLabel?: string | null;
  fields?: CheckoutField[];
  /** Le créateur a relié son numéro WhatsApp pour suivre ses commandes : on prévient l'acheteur sous le champ numéro. */
  whatsappOptIn?: { from: string } | null;
  /** Moyens proposés selon le prestataire actif (Jèko ne prend pas la carte). Absent : tous. */
  payMethods?: PayMethodId[];
}

function visitorId(): string {
  const key = "mk_vid";
  let v = localStorage.getItem(key);
  if (!v) {
    v = crypto.randomUUID();
    localStorage.setItem(key, v);
  }
  return v;
}

function send(payload: Record<string, unknown>) {
  // Le visiteur a refusé la mesure d'audience : on n'envoie rien.
  if (measureRefused()) return;
  const body = JSON.stringify(payload);
  if (navigator.sendBeacon) navigator.sendBeacon("/api/track", body);
  else fetch("/api/track", { method: "POST", body, keepalive: true }).catch(() => {});
}

export function SalesPage({ product, variants, forcedLabel, exitOffer, adIds }: { product: PublicProduct; variants: PublicVariant[]; forcedLabel?: string | null; exitOffer?: ExitOfferData | null; adIds?: AdIds | null }) {
  const [vid, setVid] = useState<string | null>(null);
  const [params, setParams] = useState<URLSearchParams | null>(null);
  const formRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setVid(visitorId());
    setParams(new URLSearchParams(window.location.search));
  }, []);

  const variant = useMemo(() => {
    if (!vid) return null;
    if (forcedLabel) return variants.find((v) => v.label === forcedLabel) ?? null;
    return pickVariant(vid, variants);
  }, [vid, variants, forcedLabel]);

  const source = params?.get("utm_source") ?? params?.get("src") ?? null;
  const preview = !!forcedLabel;

  // Visite et profondeur de lecture (25/50/75/100 %).
  useEffect(() => {
    if (!vid || !variant || preview) return;
    const base = { productId: product.id, variantId: variant.id, visitorId: vid, source };
    send({ ...base, type: "view" });
    adTrack("view", { id: product.id, title: product.title, value: product.priceXof });
    const reached = new Set<number>();
    const onScroll = () => {
      const h = document.documentElement;
      const depth = ((h.scrollTop + window.innerHeight) / h.scrollHeight) * 100;
      for (const step of [25, 50, 75, 100]) {
        if (depth >= step - 2 && !reached.has(step)) {
          reached.add(step);
          send({ ...base, type: "scroll", value: step });
        }
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, [vid, variant, preview, product.id, product.title, product.priceXof, source]);

  if (!vid) return <div className="sales muted">Chargement…</div>;
  if (!variant) return <div className="sales">Cette page n'est pas disponible pour le moment.</div>;
  const c = variant.content;
  const design = variant.design ? parseDesign(variant.design, variant.angle) : defaultDesign(variant.angle);

  function goToForm() {
    if (vid && variant && !preview) send({ productId: product.id, variantId: variant.id, visitorId: vid, source, type: "cta_click" });
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  return (
    <>
    {adIds && !preview && <AdPixels ids={adIds} />}
    {exitOffer && !preview && <ExitOffer productId={product.id} offer={exitOffer} fromPriceXof={product.priceXof} />}
    {product.banner && <PromoBanner banner={product.banner} />}
    {product.assistant && !preview && (
      <AiChat endpoint="/api/vendeur" productId={product.id} title="Une question ?" intro="Bonjour, je suis l'assistant IA de cette page. Pose-moi ta question sur le produit." whatsappHref={product.assistant.whatsappHref} />
    )}
    <PageRenderer
      content={c}
      design={design}
      product={product}
      onCta={goToForm}
      codeHtml={variant.codeHtml ?? null}
      notice={preview ? <p className="notice" style={{ margin: 0, borderRadius: 0 }}>Aperçu de la variante {variant.label}. Les visites ne sont pas comptées.</p> : null}
      checkout={
        <div ref={formRef}>
          <Checkout product={product} variantId={variant.id} visitorId={vid} source={source} cta={c.cta} initialCode={params?.get("code") ?? ""} disabled={preview} />
        </div>
      }
    />
    {variant.aiWritten && <p className="ai-mark">Texte de cette page rédigé avec l'aide d'une IA.</p>}
    </>
  );
}

function Checkout(props: {
  product: PublicProduct;
  variantId: string;
  visitorId: string;
  source: string | null;
  cta: string;
  initialCode: string;
  disabled: boolean;
}) {
  const { product } = props;
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [personalName, setPersonalName] = useState("");
  const [inputToken, setInputToken] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const soldOut = product.spotsLeft === 0;
  const [bump, setBump] = useState(false);
  const [hp, setHp] = useState("");
  const [captcha, setCaptcha] = useState("");
  const [method, setMethod] = useState<PayMethodId | null>(null);
  const [busy, setBusy] = useState(false);
  const shownAt = useRef(0);
  useEffect(() => {
    shownAt.current = Date.now();
  }, []);
  const [error, setError] = useState("");
  const [code, setCode] = useState(props.initialCode.toUpperCase());
  const [applied, setApplied] = useState<{ code: string; percent: number; personal: boolean } | null>(null);
  const sub = product.priceXof + (bump && product.bump ? product.bump.priceXof : 0);
  const total = sub - Math.round((sub * (applied?.percent ?? 0)) / 100);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (props.disabled) return;
    if (product.ask?.file && !inputToken) {
      setError("Joins ton fichier avant de payer.");
      return;
    }
    if (TURNSTILE_SITE_KEY && !captcha) {
      setError("Vérification anti-robots en cours. Réessaie dans un instant.");
      return;
    }
    setBusy(true);
    setError("");
    adTrack("checkout", { id: product.id, title: product.title, value: total });
    const res = await fetch("/api/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId: product.id,
        variantId: props.variantId,
        visitorId: props.visitorId,
        source: props.source,
        email,
        name,
        phone,
        bump,
        code: applied?.code ?? code.trim(),
        personalName: product.ask?.nameLabel ? personalName : undefined,
        inputToken: inputToken ?? undefined,
        answers,
        site_web: hp,
        turnstile: captcha,
        method,
        elapsedMs: Date.now() - shownAt.current,
        ads: adContextForCheckout(),
      }),
    });
    const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
    if (data.url) {
      window.location.href = data.url;
      return;
    }
    setError(data.error ?? "Le paiement n'a pas pu démarrer. Réessaie.");
    setBusy(false);
  }

  return (
    <form onSubmit={submit}>
      {(product.spotsLeft != null || product.salesLabel) && (
        <p className="pg-scarcity">
          {product.spotsLeft != null && (soldOut ? "Toutes les places sont vendues." : `Plus que ${product.spotsLeft} place${product.spotsLeft > 1 ? "s" : ""}.`)}
          {product.spotsLeft != null && product.salesLabel ? " " : ""}
          {product.salesLabel && <span>Déjà {product.salesLabel}.</span>}
        </p>
      )}
      {product.ask?.file?.kind === "visit_video" && <DemoVisit />}
      {product.ask?.nameLabel && (
        <>
          <label htmlFor="personal-name">{product.ask.nameLabel}</label>
          <input id="personal-name" required maxLength={40} value={personalName} onChange={(e) => setPersonalName(e.target.value)} autoComplete="off" placeholder="Il sera écrit dans le livre" />
        </>
      )}
      {product.ask?.file && <OrderFile productId={product.id} label={product.ask.file.label} onToken={setInputToken} />}
      {(product.fields ?? []).map((f) => (
        <div key={f.id}>
          <label htmlFor={`f-${f.id}`}>{f.label}{f.required ? "" : " (facultatif)"}</label>
          <input
            id={`f-${f.id}`}
            type={f.type}
            inputMode={f.type === "tel" ? "tel" : f.type === "email" ? "email" : undefined}
            required={f.required}
            maxLength={200}
            value={answers[f.id] ?? ""}
            onChange={(e) => setAnswers((a) => ({ ...a, [f.id]: e.target.value }))}
          />
        </div>
      ))}
      <label htmlFor="name">Ton nom</label>
      <input id="name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
      <label htmlFor="email">Ton e-mail (ton accès y sera envoyé)</label>
      <input id="email" type="email" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
      <PayMethodPicker value={method} onChange={setMethod} allowed={product.payMethods} />
      <label htmlFor="phone">{needsPhone(method) ? `Ton numéro ${payMethodLabel(method)}` : "Ton numéro (facultatif)"}</label>
      <input id="phone" type="tel" inputMode="tel" required={needsPhone(method)} value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" placeholder="07 07 00 00 00" pattern="[0-9 +().-]{8,20}" title="Numéro de 8 à 20 chiffres, par exemple 07 07 00 00 00" />
      {product.whatsappOptIn && (
        <p className="pg-optin small">
          {product.whatsappOptIn.from} peut t'écrire sur WhatsApp à ce numéro au sujet de cette commande (2 messages au plus). Réponds STOP pour arrêter.
        </p>
      )}
      <Honeypot value={hp} onChange={setHp} />
      <Turnstile onToken={setCaptcha} />
      {product.bump && (
        <label className="pg-bump">
          <input type="checkbox" checked={bump} onChange={(e) => setBump(e.target.checked)} />{" "}
          <b>Oui, j'ajoute « {product.bump.title} » pour {formatXof(product.bump.priceXof)}</b>
          {product.bump.description && <span className="small muted"> {product.bump.description}</span>}
        </label>
      )}
      <PromoField productId={product.id} code={code} setCode={setCode} applied={applied} setApplied={setApplied} />
      {(product.bump || applied) && <OrderRecap price={product.priceXof} bump={bump && product.bump ? product.bump : null} percent={applied?.percent ?? 0} />}
      <button className="pg-btn pg-btn-lg" type="submit" disabled={busy || props.disabled || soldOut}>
        {busy ? (method ? `Ouverture de ${payMethodLabel(method)}…` : "Redirection vers le paiement…") : props.cta}
      </button>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  );
}

/** Choix du moyen de paiement sur la page Maketia : l'acheteur arrive ensuite directement chez son opérateur. */
function PayMethodPicker({ value, onChange, allowed }: { value: PayMethodId | null; onChange: (m: PayMethodId) => void; allowed?: PayMethodId[] }) {
  const logo = (name: string) => LOGOS.find((l) => l.name === name);
  const logosFor: Record<PayMethodId, string[]> = { wave: ["Wave"], orange: ["Orange Money"], mtn: ["MTN MoMo"], moov: ["Moov Money"], card: ["Visa", "Mastercard"] };
  return (
    <fieldset className="pg-methods">
      <legend>Payer avec</legend>
      <div className="pg-methods-grid">
        {PAY_METHODS.filter((m) => !allowed || allowed.includes(m.id)).map((m) => (
          <label key={m.id} className={`pg-method${value === m.id ? " is-on" : ""}`}>
            <input type="radio" name="pay-method" value={m.id} checked={value === m.id} onChange={() => onChange(m.id)} />
            <span className="pg-method-logos" aria-hidden>
              {logosFor[m.id].map((n) => {
                const l = logo(n);
                return l?.src ? <img key={n} src={l.src} alt="" height={18} style={l.bg ? { background: l.bg, borderRadius: 3, padding: "0 2px" } : undefined} /> : null;
              })}
            </span>
            <span className="pg-method-name">{m.label}</span>
          </label>
        ))}
      </div>
      <p className="small muted pg-methods-note">Tu valides ensuite le paiement chez Wave, ton opérateur ou ta banque.</p>
    </fieldset>
  );
}

/** Récapitulatif du panier, mis à jour quand l'acheteur coche l'ajout. */
export function OrderRecap({ price, bump, percent = 0 }: { price: number; bump: { title: string; priceXof: number } | null; percent?: number }) {
  const sub = price + (bump ? bump.priceXof : 0);
  const off = Math.round((sub * percent) / 100);
  return (
    <dl className="pg-recap" aria-live="polite">
      <div><dt>Produit</dt><dd>{formatXof(price)}</dd></div>
      {bump && <div><dt>{bump.title}</dt><dd>+ {formatXof(bump.priceXof)}</dd></div>}
      {off > 0 && <div><dt>Code promo ({percent} %)</dt><dd>− {formatXof(off)}</dd></div>}
      <div className="pg-recap-total"><dt>Total</dt><dd>{formatXof(sub - off)}</dd></div>
    </dl>
  );
}

/** Champ « code promo » : vérifie le code pour afficher le nouveau prix ; le serveur le revérifie au paiement. */
function PromoField({ productId, code, setCode, applied, setApplied }: {
  productId: string;
  code: string;
  setCode: (v: string) => void;
  applied: { code: string; percent: number; personal: boolean } | null;
  setApplied: (v: { code: string; percent: number; personal: boolean } | null) => void;
}) {
  const [open, setOpen] = useState(!!code);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  async function check(value = code) {
    if (!value.trim()) return;
    setBusy(true);
    setMsg("");
    const res = await fetch("/api/checkout/code", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ productId, code: value }) });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; percent?: number; code?: string; personal?: boolean; error?: string };
    setBusy(false);
    if (data.ok && data.percent && data.code) setApplied({ code: data.code, percent: data.percent, personal: !!data.personal });
    else {
      setApplied(null);
      setMsg(data.error ?? "Ce code n'est pas valable.");
    }
  }
  useEffect(() => {
    if (code) void check(code);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!open) {
    return <button type="button" className="link-plain pg-promo-open" onClick={() => setOpen(true)}>J'ai un code promo</button>;
  }
  return (
    <div className="pg-promo">
      <label htmlFor="promo">Code promo</label>
      <div className="pg-promo-row">
        <input id="promo" value={code} onChange={(e) => { setCode(e.target.value.toUpperCase()); setApplied(null); setMsg(""); }} autoComplete="off" maxLength={20} />
        <button type="button" className="pg-promo-btn" onClick={() => check()} disabled={busy || !code.trim()}>{busy ? "…" : "Appliquer"}</button>
      </div>
      {applied && <p className="small" role="status">−{applied.percent} % appliqués{applied.personal ? " (valable avec l'adresse e-mail qui a reçu le code)" : ""}.</p>}
      {msg && <p className="small error" role="alert">{msg}</p>}
    </div>
  );
}
