"use client";
import { PaymentLogos } from "./PaymentLogos.tsx";
import { ExitOffer, type ExitOfferData } from "./ExitOffer.tsx";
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
}

export interface PublicProduct extends RenderProduct {
  id: string;
  bump: { title: string; description: string | null; priceXof: number } | null;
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
    {exitOffer && !preview && <ExitOffer productId={product.id} offer={exitOffer} />}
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
  const [bump, setBump] = useState(false);
  const [hp, setHp] = useState("");
  const [busy, setBusy] = useState(false);
  const shownAt = useRef(0);
  useEffect(() => {
    shownAt.current = Date.now();
  }, []);
  const [error, setError] = useState("");
  const total = product.priceXof + (bump && product.bump ? product.bump.priceXof : 0);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (props.disabled) return;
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
        code: props.initialCode,
        site_web: hp,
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
      {props.initialCode && <p className="small">Code {props.initialCode} : la réduction sera appliquée s'il est encore valable.</p>}
      <label htmlFor="name">Ton nom</label>
      <input id="name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
      <label htmlFor="email">Ton e-mail (ton accès y sera envoyé)</label>
      <input id="email" type="email" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
      <label htmlFor="phone">Ton numéro (facultatif)</label>
      <input id="phone" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" placeholder="07 07 00 00 00" pattern="[0-9 +().-]{8,20}" title="Numéro de 8 à 20 chiffres, par exemple 07 07 00 00 00" />
      <Honeypot value={hp} onChange={setHp} />
      {product.bump && (
        <label className="pg-bump">
          <input type="checkbox" checked={bump} onChange={(e) => setBump(e.target.checked)} />{" "}
          <b>Oui, j'ajoute « {product.bump.title} » pour {formatXof(product.bump.priceXof)}</b>
          {product.bump.description && <span className="small muted"> {product.bump.description}</span>}
        </label>
      )}
      {product.bump && <OrderRecap price={product.priceXof} bump={bump ? product.bump : null} />}
      <button className="pg-btn pg-btn-lg" type="submit" disabled={busy || props.disabled}>{busy ? "Redirection vers le paiement…" : props.cta}</button>
      <PaymentLogos />
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  );
}

/** Récapitulatif du panier, mis à jour quand l'acheteur coche l'ajout. */
export function OrderRecap({ price, bump }: { price: number; bump: { title: string; priceXof: number } | null }) {
  return (
    <dl className="pg-recap" aria-live="polite">
      <div><dt>Produit</dt><dd>{formatXof(price)}</dd></div>
      {bump && <div><dt>{bump.title}</dt><dd>+ {formatXof(bump.priceXof)}</dd></div>}
      <div className="pg-recap-total"><dt>Total</dt><dd>{formatXof(price + (bump ? bump.priceXof : 0))}</dd></div>
    </dl>
  );
}
