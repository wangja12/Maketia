"use client";
import { PaymentLogos } from "./PaymentLogos.tsx";
import { useEffect, useMemo, useRef, useState } from "react";
import { pickVariant } from "@/lib/core/abtest.ts";
import { formatXof } from "@/lib/core/money.ts";
import type { SalesPageContent } from "@/lib/core/salespage.ts";

export interface PublicVariant {
  id: string;
  label: string;
  status: "active" | "paused" | "winner";
  weight: number;
  content: SalesPageContent;
}

export interface PublicProduct {
  id: string;
  title: string;
  type: "file" | "course";
  priceXof: number;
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
  const body = JSON.stringify(payload);
  if (navigator.sendBeacon) navigator.sendBeacon("/api/track", body);
  else fetch("/api/track", { method: "POST", body, keepalive: true }).catch(() => {});
}

export function SalesPage({ product, variants, forcedLabel }: { product: PublicProduct; variants: PublicVariant[]; forcedLabel?: string | null }) {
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
  }, [vid, variant, preview, product.id, source]);

  if (!vid) return <div className="sales muted">Chargement…</div>;
  if (!variant) return <div className="sales">Cette page n'est pas disponible pour le moment.</div>;
  const c = variant.content;

  function goToForm() {
    if (vid && variant && !preview) send({ productId: product.id, variantId: variant.id, visitorId: vid, source, type: "cta_click" });
    formRef.current?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <div className="sales">
      {preview && <p className="notice">Aperçu de la variante {variant.label}. Les visites ne sont pas comptées.</p>}
      <h1>{c.headline}</h1>
      <p className="sub">{c.subheadline}</p>
      <button className="cta" onClick={goToForm}>{c.cta}</button>

      {c.problem.length > 0 && (
        <>
          <h2>Tu te reconnais ?</h2>
          <ul>{c.problem.map((p, i) => <li key={i}>{p}</li>)}</ul>
        </>
      )}
      <p><b>{c.promise}</b></p>

      <h2>Ce que tu y gagnes</h2>
      <ul>{c.benefits.map((b, i) => <li key={i}>{b}</li>)}</ul>

      {c.contents.length > 0 && (
        <>
          <h2>Ce que tu reçois</h2>
          <ul>{c.contents.map((b, i) => <li key={i}>{b}</li>)}</ul>
        </>
      )}
      {c.bonus && (
        <div className="card"><b>Bonus :</b> {c.bonus}</div>
      )}
      {c.guarantee && <p className="muted">{c.guarantee}</p>}

      <div ref={formRef}>
        <Checkout product={product} variantId={variant.id} visitorId={vid} source={source} cta={c.cta} initialCode={params?.get("code") ?? ""} disabled={preview} />
      </div>

      {c.faq.length > 0 && (
        <>
          <h2>Questions fréquentes</h2>
          {c.faq.map((f, i) => (
            <details key={i}>
              <summary>{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
        </>
      )}

      <div className="sticky">
        <button className="cta" onClick={goToForm}>{c.cta} · {formatXof(product.priceXof)}</button>
      </div>
    </div>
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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const total = product.priceXof + (bump && product.bump ? product.bump.priceXof : 0);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (props.disabled) return;
    setBusy(true);
    setError("");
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
    <form onSubmit={submit} className="card">
      <h2>Obtenir « {product.title} »</h2>
      <p className="price">{formatXof(total)}</p>
      {props.initialCode && <p className="small">Code {props.initialCode} : la réduction sera appliquée s'il est encore valable.</p>}
      <label htmlFor="name">Ton nom</label>
      <input id="name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
      <label htmlFor="email">Ton e-mail (ton accès y sera envoyé)</label>
      <input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
      <label htmlFor="phone">Ton numéro (facultatif)</label>
      <input id="phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" placeholder="07 07 00 00 00" />
      {product.bump && (
        <label className="card" style={{ fontWeight: 400, cursor: "pointer" }}>
          <input type="checkbox" checked={bump} onChange={(e) => setBump(e.target.checked)} />{" "}
          <b>Oui, j'ajoute « {product.bump.title} » pour {formatXof(product.bump.priceXof)}</b>
          {product.bump.description && <span className="small muted"> {product.bump.description}</span>}
        </label>
      )}
      <button className="cta" type="submit" disabled={busy || props.disabled}>{busy ? "Redirection vers le paiement…" : props.cta}</button>
      <p className="small muted">Paiement sécurisé : Wave, Orange Money, MTN, Moov ou carte bancaire.</p>
      <PaymentLogos />
      {error && <p className="error">{error}</p>}
    </form>
  );
}
