"use client";
import { useActionState, useMemo, useState } from "react";
import { CATEGORIES, bpsLabel, creatorNetWithAffiliate, parsePercentToBps } from "@/lib/core/affiliation.ts";
import { formatXof } from "@/lib/core/money.ts";
import { saveAffiliation, saveOfferSettings, type ActionResult } from "../../affiliation-actions.ts";

function Msg({ r }: { r: ActionResult | null }) {
  if (!r) return null;
  return <p className={r.ok ? "small ok-text" : "small error"} role="status">{r.ok ? r.message : r.error}</p>;
}

function CategorySelect({ value }: { value: string | null }) {
  return (
    <select name="category" defaultValue={value ?? ""} required>
      <option value="" disabled>Choisir…</option>
      {CATEGORIES.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
    </select>
  );
}

export function AffiliationPanel(props: {
  productId: string;
  priceXof: number;
  platformBps: number;
  category: string | null;
  bps: number | null;
  nextBps: number | null;
  nextAt: string | null;
  endsAt: string | null;
  isPrivate: boolean;
  inviteUrl: string | null;
  notes: string | null;
}) {
  const [state, action, pending] = useActionState(saveAffiliation, null);
  const [open, setOpen] = useState(props.bps != null && !props.endsAt);
  const [percent, setPercent] = useState(String((props.nextBps ?? props.bps ?? 3000) / 100));
  const bps = parsePercentToBps(percent);
  const split = useMemo(() => (bps ? creatorNetWithAffiliate(props.priceXof, props.platformBps, bps) : null), [bps, props.priceXof, props.platformBps]);
  return (
    <form action={action}>
      <input type="hidden" name="product_id" value={props.productId} />
      <label>Catégorie du produit</label>
      <CategorySelect value={props.category} />
      <label className="row" style={{ fontWeight: 400, marginTop: 12 }}>
        <input type="checkbox" name="open" checked={open} onChange={(e) => setOpen(e.target.checked)} /> Ouvrir ce produit aux affiliés
      </label>
      {props.endsAt && (
        <p className="notice small">L'affiliation se ferme le {new Date(props.endsAt).toLocaleDateString("fr-FR")}. Recoche la case pour la garder ouverte.</p>
      )}
      {open && (
        <>
          <label htmlFor="aff-percent">Part de l'affilié sur chaque vente (%)</label>
          <input id="aff-percent" name="percent" inputMode="decimal" value={percent} onChange={(e) => setPercent(e.target.value)} />
          {split ? (
            <p className="small muted">
              Sur une vente à {formatXof(props.priceXof)} : l'affilié reçoit {formatXof(split.affiliate)}, Maketia {formatXof(split.platform)},
              tu gardes {formatXof(split.creator)}.
            </p>
          ) : (
            <p className="small error">Entre 5 et 80 %.</p>
          )}
          {props.nextBps != null && props.nextAt && (
            <p className="small muted">
              Baisse prévue à {bpsLabel(props.nextBps)} le {new Date(props.nextAt).toLocaleDateString("fr-FR")} (préavis de 7 jours pour tes affiliés).
            </p>
          )}
          <label className="row" style={{ fontWeight: 400 }}>
            <input type="checkbox" name="private" defaultChecked={props.isPrivate} /> Réservé aux affiliés que j'invite (masqué du catalogue)
          </label>
          {props.isPrivate && props.inviteUrl && (
            <p className="small">Lien d'invitation à envoyer à tes affiliés : <code className="break">{props.inviteUrl}</code></p>
          )}
          <label>Consignes pour tes affiliés (facultatif)</label>
          <textarea name="notes" rows={3} maxLength={2000} defaultValue={props.notes ?? ""} placeholder="À qui s'adresse le produit, ce qu'il faut mettre en avant, ce qu'il ne faut pas promettre…" />
        </>
      )}
      {!open && <input type="hidden" name="notes" value={props.notes ?? ""} />}
      <button type="submit" disabled={pending}>{pending ? "Enregistrement…" : "Enregistrer"}</button>
      <Msg r={state} />
    </form>
  );
}

export function OfferSettingsPanel(props: {
  productId: string;
  category: string | null;
  acceptsMaketiaOffer: boolean;
  sharePercent: number;
  exitOffer: string;
  exitProductId: string | null;
  cheaperProducts: { id: string; title: string; price_xof: number }[];
}) {
  const [state, action, pending] = useActionState(saveOfferSettings, null);
  const [exit, setExit] = useState(props.exitOffer);
  return (
    <form action={action}>
      <input type="hidden" name="product_id" value={props.productId} />
      <label>Catégorie du produit</label>
      <CategorySelect value={props.category} />
      <p className="small muted">Maketia ne propose jamais un produit de la même catégorie que le tien.</p>
      <label className="row" style={{ fontWeight: 400 }}>
        <input type="checkbox" name="accepts_maketia_offer" defaultChecked={props.acceptsMaketiaOffer} /> Après l'achat, laisser Maketia proposer
        un de ses produits. Je touche {props.sharePercent} % de chaque vente.
      </label>
      <p className="small muted">Elle passe toujours après ton offre après achat, jamais à sa place.</p>
      <label htmlFor="exit-offer">Offre au visiteur qui part sans acheter</label>
      <select id="exit-offer" name="exit_offer" value={exit} onChange={(e) => setExit(e.target.value)}>
        <option value="none">Aucune</option>
        <option value="own">Un de mes produits moins cher</option>
        <option value="maketia">Une offre Maketia moins chère ({props.sharePercent} % pour moi)</option>
      </select>
      {exit === "own" &&
        (props.cheaperProducts.length ? (
          <select name="exit_product_id" defaultValue={props.exitProductId ?? ""} required>
            <option value="" disabled>Choisir le produit…</option>
            {props.cheaperProducts.map((p) => <option key={p.id} value={p.id}>{p.title} · {formatXof(p.price_xof)}</option>)}
          </select>
        ) : (
          <p className="small error">Tu n'as pas encore de produit en ligne moins cher que celui-ci.</p>
        ))}
      <button type="submit" disabled={pending}>{pending ? "Enregistrement…" : "Enregistrer"}</button>
      <Msg r={state} />
    </form>
  );
}
