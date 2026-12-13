"use client";
import { useEffect, useState } from "react";
import { pickVariant } from "@/lib/core/abtest.ts";
import { formatXof } from "@/lib/core/money.ts";
import { ANGLES, type Angle } from "@/lib/core/salespage.ts";

/** Montre quelle page ce visiteur verrait, et qu'il la reverra à chaque retour (même appareil). */
export function WhichPage({ pages }: { pages: { label: string; angle: Angle }[] }) {
  const [mine, setMine] = useState<{ label: string; angle: Angle } | null>(null);
  useEffect(() => {
    let v = localStorage.getItem("mk_vid");
    if (!v) {
      v = crypto.randomUUID();
      localStorage.setItem("mk_vid", v);
    }
    const p = pickVariant(v, pages.map((x) => ({ ...x, id: x.label, weight: 1, status: "active" as const })));
    setMine(p ? { label: p.label, angle: p.angle } : null);
  }, [pages]);
  if (!mine) return null;
  return (
    <p className="mq-you">
      <span>Sur ce téléphone ou cet ordinateur, le lien unique t'afficherait la page <b>{mine.label}</b> ({ANGLES[mine.angle].label}). Recharge : c'est toujours la même.</span>
    </p>
  );
}

type Offer = { title: string; pitch: string; priceXof: number };

/** Démonstration des offres proposées par l'IA : le créateur relit, modifie et valide. */
export function OffersDemo({ initial, productPrice }: { initial: { remainingPain: string; bump: Offer; upsell: Offer }; productPrice: number }) {
  const [bump, setBump] = useState(initial.bump);
  const [upsell, setUpsell] = useState(initial.upsell);
  const [done, setDone] = useState(false);
  const field = (o: Offer, set: (o: Offer) => void) => (
    <>
      <label className="small">Titre</label>
      <input value={o.title} onChange={(e) => { set({ ...o, title: e.target.value }); setDone(false); }} />
      <label className="small">Présentation</label>
      <textarea rows={2} value={o.pitch} onChange={(e) => { set({ ...o, pitch: e.target.value }); setDone(false); }} />
      <label className="small">Prix (FCFA)</label>
      <input type="number" min={100} step={500} value={o.priceXof} onChange={(e) => { set({ ...o, priceXof: Number(e.target.value) || 0 }); setDone(false); }} />
    </>
  );
  return (
    <div>
      <div className="notice" style={{ marginBottom: 16 }}>
        <b>Ce qui reste difficile après l'achat, selon l'IA :</b> {initial.remainingPain}
      </div>
      <div className="mq-offer">
        <div className="mq-card">
          <span className="mq-tag">Au paiement · case à cocher</span>
          {field(bump, setBump)}
          <p className="small muted">Panier avec l'ajout : {formatXof(productPrice + bump.priceXof)}</p>
        </div>
        <div className="mq-card">
          <span className="mq-tag">Juste après le paiement</span>
          {field(upsell, setUpsell)}
          <p className="small muted">Proposé sur la page de remerciement, en un clic.</p>
        </div>
      </div>
      <p style={{ marginTop: 16 }}>
        <button type="button" onClick={() => setDone(true)}>{done ? "Validé (maquette, rien n'est enregistré)" : "Valider ces deux offres"}</button>
      </p>
    </div>
  );
}
