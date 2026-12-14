"use client";
import { useCallback, useEffect, useState } from "react";
import { formatXof } from "@/lib/core/money.ts";

export type UpsellView = { title: string; pitch: string | null; priceXof: number };

/** Carte de l'offre après paiement. preview : affichage seul (maquette, éditeur), sans paiement. */
export function UpsellCard({ offer, onAccept, onDecline, busy, error }: {
  offer: UpsellView;
  onAccept?: () => void;
  onDecline?: () => void;
  busy?: boolean;
  error?: string;
}) {
  return (
    <section className="upsell" aria-labelledby="upsell-title">
      <p className="upsell-tag">Offre réservée aux acheteurs · une seule fois</p>
      <h2 id="upsell-title">{offer.title}</h2>
      {offer.pitch && <p>{offer.pitch}</p>}
      <p className="upsell-price">{formatXof(offer.priceXof)}</p>
      <button type="button" className="button big upsell-yes" onClick={onAccept} disabled={busy}>
        {busy ? "Ouverture du paiement…" : `Oui, je l'ajoute pour ${formatXof(offer.priceXof)}`}
      </button>
      <button type="button" className="link-plain upsell-no" onClick={onDecline} disabled={busy}>
        Non merci, je garde seulement mon achat
      </button>
      <p className="small muted">Tes coordonnées sont déjà remplies : il te reste seulement à valider le paiement.</p>
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
}

/** Offre après paiement sur la page de remerciement : un nouveau paiement, déjà prérempli. */
export function UpsellOffer({ reference, offer, onHidden }: { reference: string; offer: UpsellView; onHidden?: () => void }) {
  const key = `mk_upsell_no_${reference}`;
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    try {
      if (window.localStorage.getItem(key) === "1") {
        setHidden(true);
        onHidden?.();
      }
    } catch {}
  }, [key, onHidden]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (hidden) return null;

  async function accept() {
    setBusy(true);
    setError("");
    const res = await fetch("/api/checkout/upsell", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reference }),
    });
    const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
    if (data.url) {
      window.location.href = data.url;
      return;
    }
    setError(data.error ?? "Le paiement n'a pas pu démarrer. Réessaie.");
    setBusy(false);
  }
  function decline() {
    try {
      window.localStorage.setItem(key, "1");
    } catch {}
    setHidden(true);
    onHidden?.();
  }
  return <UpsellCard offer={offer} onAccept={accept} onDecline={decline} busy={busy} error={error} />;
}

export type MaketiaOfferView = { productId: string; title: string; pitch: string | null; priceXof: number };

/** Offre Maketia : montrée après l'offre du créateur (refusée ou absente), une seule fois. */
export function MaketiaOffer({ reference, offer }: { reference: string; offer: MaketiaOfferView }) {
  const key = `mk_offre_maketia_no_${reference}`;
  const [hidden, setHidden] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    try {
      if (window.localStorage.getItem(key) === "1") setHidden(true);
    } catch {}
  }, [key]);
  if (hidden) return null;
  async function accept() {
    setBusy(true);
    setError("");
    const res = await fetch("/api/checkout/offre-maketia", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reference, productId: offer.productId }),
    });
    const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
    if (data.url) {
      window.location.href = data.url;
      return;
    }
    setError(data.error ?? "Le paiement n'a pas pu démarrer. Réessaie.");
    setBusy(false);
  }
  function decline() {
    try {
      window.localStorage.setItem(key, "1");
    } catch {}
    setHidden(true);
  }
  return (
    <section className="upsell upsell-maketia" aria-labelledby="offre-maketia-title">
      <p className="upsell-tag">Proposé par Maketia</p>
      <h2 id="offre-maketia-title">{offer.title}</h2>
      {offer.pitch && <p>{offer.pitch}</p>}
      <p className="upsell-price">{formatXof(offer.priceXof)}</p>
      <button type="button" className="button big upsell-yes" onClick={accept} disabled={busy}>
        {busy ? "Ouverture du paiement…" : `Je le prends pour ${formatXof(offer.priceXof)}`}
      </button>
      <button type="button" className="link-plain upsell-no" onClick={decline} disabled={busy}>
        Non merci
      </button>
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
}

/** Offres après l'achat, dans l'ordre : d'abord celle du créateur, puis celle de Maketia. */
export function AfterPurchaseOffers({ reference, upsell, maketia }: { reference: string; upsell: UpsellView | null; maketia: MaketiaOfferView | null }) {
  const [creatorDone, setCreatorDone] = useState(!upsell);
  const done = useCallback(() => setCreatorDone(true), []);
  return (
    <>
      {upsell && <UpsellOffer reference={reference} offer={upsell} onHidden={done} />}
      {creatorDone && maketia && <MaketiaOffer reference={reference} offer={maketia} />}
    </>
  );
}
