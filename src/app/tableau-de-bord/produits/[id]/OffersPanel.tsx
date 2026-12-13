"use client";
import { useState, useTransition } from "react";
import { formatXof } from "@/lib/core/money.ts";
import { acceptOffers, proposeOffers } from "../../pages-actions.ts";

type Offer = { title: string; pitch: string; priceXof: number };

export function OffersPanel({
  productId,
  productPrice,
  current,
}: {
  productId: string;
  productPrice: number;
  current: { remainingPain: string | null; bump: Offer | null; upsell: Offer | null };
}) {
  const [pain, setPain] = useState(current.remainingPain ?? "");
  const [bump, setBump] = useState<Offer | null>(current.bump);
  const [upsell, setUpsell] = useState<Offer | null>(current.upsell);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  function propose() {
    start(async () => {
      const r = await proposeOffers(productId);
      if (!r.ok) return setMsg({ ok: false, text: r.error });
      setPain(r.ideas.remainingPain);
      setBump(r.ideas.bump);
      setUpsell(r.ideas.upsell);
      setMsg({ ok: true, text: "Propositions prêtes. Relis, modifie si besoin, puis valide." });
    });
  }
  function accept() {
    start(async () => {
      const r = await acceptOffers({ productId, remainingPain: pain, bump, upsell });
      setMsg(r.ok ? { ok: true, text: "Offres enregistrées. L'ajout au paiement apparaît sur tes pages." } : { ok: false, text: r.error });
    });
  }

  const box = (label: string, o: Offer | null, set: (o: Offer | null) => void, note: string) => (
    <div className="mq-card">
      <span className="mq-tag">{label}</span>
      {o ? (
        <>
          <label className="small">Titre</label>
          <input value={o.title} onChange={(e) => set({ ...o, title: e.target.value })} />
          <label className="small">Présentation</label>
          <textarea rows={2} value={o.pitch} onChange={(e) => set({ ...o, pitch: e.target.value })} />
          <label className="small">Prix (FCFA)</label>
          <input type="number" min={100} step={500} value={o.priceXof} onChange={(e) => set({ ...o, priceXof: Number(e.target.value) || 0 })} />
          <p className="small muted">{note}</p>
          <button type="button" className="secondary" onClick={() => set(null)}>Retirer cette offre</button>
        </>
      ) : (
        <p className="small muted">Aucune offre pour le moment.</p>
      )}
    </div>
  );

  return (
    <div>
      {pain && (
        <div className="notice" style={{ marginBottom: 12 }}>
          <b>Ce qui reste difficile après l'achat :</b> {pain}
        </div>
      )}
      <div className="mq-offer">
        {box("Au paiement · case à cocher", bump, setBump, bump ? `Panier avec l'ajout : ${formatXof(productPrice + bump.priceXof)}` : "")}
        {box("Juste après le paiement", upsell, setUpsell, "Enregistrée maintenant, affichée après le paiement dans une prochaine version.")}
      </div>
      <div className="row" style={{ marginTop: 12 }}>
        <button type="button" className="secondary" disabled={pending} onClick={propose}>{pending ? "L'IA réfléchit…" : "Proposer avec l'IA"}</button>
        <button type="button" disabled={pending || (!bump && !upsell && !current.bump && !current.upsell)} onClick={accept}>Valider les offres</button>
      </div>
      {msg && <p className={msg.ok ? "small" : "small error"}>{msg.text}</p>}
    </div>
  );
}
