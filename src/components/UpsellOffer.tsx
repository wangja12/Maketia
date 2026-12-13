"use client";
import { useEffect, useState } from "react";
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
export function UpsellOffer({ reference, offer }: { reference: string; offer: UpsellView }) {
  const key = `mk_upsell_no_${reference}`;
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    try {
      if (window.localStorage.getItem(key) === "1") setHidden(true);
    } catch {}
  }, [key]);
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
  }
  return <UpsellCard offer={offer} onAccept={accept} onDecline={decline} busy={busy} error={error} />;
}
