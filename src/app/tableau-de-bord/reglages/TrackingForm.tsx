"use client";
import { useActionState } from "react";
import { saveTracking } from "../tracking-actions.ts";

export function TrackingForm(props: {
  metaPixelId: string | null;
  hasMetaToken: boolean;
  tiktokPixelId: string | null;
  hasTiktokToken: boolean;
  googleTagId: string | null;
  googleAdsConversion: string | null;
}) {
  const [state, action, pending] = useActionState(saveTracking, null);
  return (
    <form action={action} className="card" id="suivi">
      <h2>Suivi publicitaire</h2>
      <p className="small muted">
        Pour mesurer tes publicités Facebook, Instagram, TikTok et Google sur tes pages de vente. Les pixels ne se chargent que chez les
        visiteurs qui acceptent le bandeau. À l'achat, Maketia envoie aussi la vente depuis le serveur, avec l'e-mail et le numéro de
        l'acheteur hachés (illisibles), et le même identifiant que le pixel pour ne pas la compter deux fois.
      </p>
      <h3>Meta (Facebook et Instagram)</h3>
      <label htmlFor="meta_pixel_id">Identifiant du pixel</label>
      <input id="meta_pixel_id" name="meta_pixel_id" inputMode="numeric" defaultValue={props.metaPixelId ?? ""} placeholder="123456789012345" />
      <label htmlFor="meta_capi_token">Jeton de l'API Conversions (facultatif)</label>
      <input id="meta_capi_token" name="meta_capi_token" type="password" autoComplete="off"
        placeholder={props.hasMetaToken ? "Jeton enregistré : laisse vide pour le garder" : "Gestionnaire d'événements > Paramètres > Générer un jeton"} />
      {props.hasMetaToken && (
        <label className="row small" style={{ fontWeight: 400 }}><input type="checkbox" name="drop_meta_token" /> Retirer le jeton enregistré</label>
      )}
      <h3>TikTok</h3>
      <label htmlFor="tiktok_pixel_id">Code du pixel</label>
      <input id="tiktok_pixel_id" name="tiktok_pixel_id" defaultValue={props.tiktokPixelId ?? ""} placeholder="C4ABCDEF1234567890XY" />
      <label htmlFor="tiktok_token">Jeton de l'API Events (facultatif)</label>
      <input id="tiktok_token" name="tiktok_token" type="password" autoComplete="off"
        placeholder={props.hasTiktokToken ? "Jeton enregistré : laisse vide pour le garder" : "Gestionnaire d'événements TikTok > Paramètres"} />
      {props.hasTiktokToken && (
        <label className="row small" style={{ fontWeight: 400 }}><input type="checkbox" name="drop_tiktok_token" /> Retirer le jeton enregistré</label>
      )}
      <h3>Google</h3>
      <label htmlFor="google_tag_id">Identifiant Google Analytics ou Google Ads</label>
      <input id="google_tag_id" name="google_tag_id" defaultValue={props.googleTagId ?? ""} placeholder="G-XXXXXXXXXX ou AW-123456789" />
      <label htmlFor="google_ads_conversion">Conversion Google Ads « achat » (facultatif)</label>
      <input id="google_ads_conversion" name="google_ads_conversion" defaultValue={props.googleAdsConversion ?? ""} placeholder="AW-123456789/AbCdEfGh" />
      <p className="small muted">Événements envoyés : visite de la page, début du paiement, achat (avec le montant en FCFA).</p>
      <button type="submit" disabled={pending}>{pending ? "Enregistrement…" : "Enregistrer"}</button>
      {state && <p className={state.ok ? "small ok-text" : "small error"} role="status">{state.ok ? state.message : state.error}</p>}
    </form>
  );
}
