"use client";
import { useEffect, useState } from "react";
import { pickVariant } from "@/lib/core/abtest.ts";
import { formatXof } from "@/lib/core/money.ts";
import { ANGLES, type Angle } from "@/lib/core/salespage.ts";
import { OrderRecap } from "@/components/SalesPage.tsx";
import { UpsellCard } from "@/components/UpsellOffer.tsx";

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
  const [checked, setChecked] = useState(false);
  const [after, setAfter] = useState<"offer" | "yes" | "no">("offer");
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
      <h3 className="mq-sub">Ce que voit l'acheteur</h3>
      <div className="mq-offer">
        <div className="mq-card mq-buyer">
          <span className="mq-tag">Formulaire de paiement</span>
          <div className="pg-price-box mq-price-box">
            <label className="pg-bump">
              <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />{" "}
              <span>
                <b>Oui, j'ajoute « {bump.title} » pour {formatXof(bump.priceXof)}</b>
                <span className="small muted"> {bump.pitch}</span>
              </span>
            </label>
            <OrderRecap price={productPrice} bump={checked ? { title: bump.title, priceXof: bump.priceXof } : null} />
            <span className="pg-btn pg-btn-lg mq-fake-btn">Payer {formatXof(productPrice + (checked ? bump.priceXof : 0))}</span>
          </div>
        </div>
        <div className="mq-card mq-buyer">
          <span className="mq-tag">Page de remerciement</span>
          <p className="mq-thanks"><b>Merci, c'est payé.</b> Tes fichiers sont plus bas sur la page.</p>
          {after === "offer" && (
            <UpsellCard offer={{ title: upsell.title, pitch: upsell.pitch, priceXof: upsell.priceXof }} onAccept={() => setAfter("yes")} onDecline={() => setAfter("no")} />
          )}
          {after === "yes" && (
            <p className="notice">Ici, l'acheteur part directement sur un second paiement de {formatXof(upsell.priceXof)}, avec son nom, son e-mail et son numéro déjà remplis. <button type="button" className="link-plain" onClick={() => setAfter("offer")}>Revoir l'offre</button></p>
          )}
          {after === "no" && (
            <p className="notice">L'offre disparaît et ne revient plus pour cet achat. <button type="button" className="link-plain" onClick={() => setAfter("offer")}>Revoir l'offre</button></p>
          )}
        </div>
      </div>
      <p style={{ marginTop: 16 }}>
        <button type="button" onClick={() => setDone(true)}>{done ? "Validé (maquette, rien n'est enregistré)" : "Valider ces deux offres"}</button>
      </p>
    </div>
  );
}
