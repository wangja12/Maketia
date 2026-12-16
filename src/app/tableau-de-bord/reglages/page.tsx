import { currentUser } from "@/lib/auth/index.ts";
import { iso, one, q } from "@/lib/db/index.ts";
import { AiAccess } from "./AiAccess.tsx";
import { TrackingForm } from "./TrackingForm.tsx";
import { KycForm } from "./KycForm.tsx";
import { AvatarForm } from "./AvatarForm.tsx";
import { WhatsAppFollowUps } from "./WhatsAppFollowUps.tsx";
import { avatarSrc, initialOf } from "@/lib/core/avatar.ts";
import { PasskeyAdd } from "@/components/Passkeys.tsx";
import { deletePasskey, setDirectory } from "../kyc-actions.ts";
import { connectPayoutAction, logoutEverywhere, savePasswordAction, savePaystackKey, saveSettings } from "../actions.ts";
import { siteUrl } from "@/lib/env.ts";
import { whatsappApiReady } from "@/lib/services/whatsapp-api.ts";

const OPERATORS = [
  { value: "wave", label: "Wave" },
  { value: "orange", label: "Orange Money" },
  { value: "mtn", label: "MTN MoMo" },
  { value: "moov", label: "Moov Money" },
];

export default async function Settings({ searchParams }: { searchParams: Promise<{ versement?: string; mdp?: string; identite?: string; photo?: string; wa?: string }> }) {
  const sp = await searchParams;
  const user = (await currentUser())!;
  const p = await one<{
    display_name: string | null;
    whatsapp: string | null;
    payout_name: string | null;
    payout_phone: string | null;
    payout_operator: string | null;
    payout_status: string;
    payout_error: string | null;
    telegram_chat_id: string | null;
    telegram_link_code: string | null;
    payment_mode: string;
    commission_bps: number;
    meta_pixel_id: string | null;
    has_meta_token: boolean;
    tiktok_pixel_id: string | null;
    has_tiktok_token: boolean;
    google_tag_id: string | null;
    google_ads_conversion: string | null;
    shop_slug: string | null;
    shop_intro: string | null;
    has_password: boolean;
    kyc_status: string;
    kyc_note: string | null;
    in_directory: boolean;
    whatsapp_alerts: boolean;
    avatar_path: string | null;
    avatar_updated_at: Date | string | null;
    google_picture_url: string | null;
  }>`
    select display_name, whatsapp, payout_name, payout_phone, payout_operator, payout_status, payout_error,
           telegram_chat_id, telegram_link_code, payment_mode, commission_bps,
           meta_pixel_id, meta_capi_token_enc is not null as has_meta_token, tiktok_pixel_id, tiktok_token_enc is not null as has_tiktok_token,
           google_tag_id, google_ads_conversion, shop_slug, shop_intro, password_hash is not null as has_password, kyc_status, kyc_note, in_directory, whatsapp_alerts,
           avatar_path, avatar_updated_at, google_picture_url
    from profiles where id = ${user.id}`;
  const passkeys = await q<{ id: string; name: string | null; created_at: Date | string }>`
    select id, name, created_at from passkeys where profile_id = ${user.id} order by created_at`;
  const keys = await q<{ id: string; name: string; hint: string; created_at: unknown; last_used_at: unknown }>`
    select id, name, hint, created_at, last_used_at from api_tokens
    where creator_id = ${user.id} and revoked_at is null order by created_at desc`;
  const bot = process.env.TELEGRAM_BOT_USERNAME;
  const commission = ((p?.commission_bps ?? 1000) / 100).toString().replace(".", ",");

  return (
    <div className="narrow">
      <h1>Réglages</h1>

      <div className="card">
        <h2>Recevoir mes gains</h2>
        <p>
          Donne ton numéro Mobile Money. Ta part de chaque vente y sera versée dès que le versement automatique est ouvert sur
          Maketia : le prix payé moins {commission} % pour Maketia, qui paie aussi les frais du paiement Mobile Money.
        </p>
        {sp.versement === "ok" && <p className="notice">C'est enregistré.</p>}
        {p?.payout_status === "active" && <p><span className="badge ok">actif</span> Versements vers {p.payout_phone}.</p>}
        {p?.payout_status === "pending" && (
          <p className="notice">Ton numéro est enregistré. Tes ventes s'ouvriront dès que le versement automatique sera activé sur Maketia.</p>
        )}
        {p?.payout_status === "error" && <p className="error">{p.payout_error}</p>}
        <form action={connectPayoutAction}>
          <label>Nom du titulaire du compte Mobile Money</label>
          <input name="payout_name" defaultValue={p?.payout_name ?? ""} required placeholder="Comme sur ta pièce d'identité" />
          <label>Opérateur</label>
          <select name="payout_operator" defaultValue={p?.payout_operator ?? "wave"} required>
            {OPERATORS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <label>Numéro</label>
          <input name="payout_phone" defaultValue={p?.payout_phone ?? ""} required placeholder="07 07 00 00 00" inputMode="tel" />
          <button type="submit" style={{ marginTop: 12 }}>Enregistrer mon numéro</button>
        </form>
      </div>

      <div className="card" id="identite">
        <h2>Vérifier mon identité</h2>
        <p className="muted">Demandée une seule fois, avant ton premier versement : une photo de ta pièce d'identité, au même nom que ton compte Mobile Money. Elle reste privée et sert seulement à vérifier que c'est bien toi qui reçois l'argent.</p>
        {sp.identite === "ok" && <p className="notice">Pièce reçue. Maketia la vérifie et te prévient.</p>}
        {sp.identite === "lourd" && <p className="error">Fichier trop lourd : 1,9 Mo au plus. Une photo du téléphone est réduite automatiquement ; pour un PDF, envoie plutôt une photo.</p>}
        {sp.identite === "format" && <p className="error">Envoie une photo (JPEG, PNG, WebP) ou un PDF.</p>}
        {p?.kyc_status === "approved" && <p><span className="badge ok">vérifiée</span> Ton identité est vérifiée.</p>}
        {p?.kyc_status === "pending" && <p><span className="badge warn">en cours</span> Ta pièce est en cours de vérification.</p>}
        {p?.kyc_status === "rejected" && <p className="error">Ta pièce n'a pas été validée{p.kyc_note ? ` : ${p.kyc_note}` : ""}. Tu peux en envoyer une autre.</p>}
        {p?.kyc_status !== "approved" && p?.kyc_status !== "pending" && <KycForm />}
      </div>

      <div className="card" id="profil">
        <h2>Mon profil</h2>
        <AvatarForm
          src={avatarSrc(p ? { id: user.id, ...p } : null)}
          initial={initialOf(p?.display_name || user.email)}
          own={Boolean(p?.avatar_path)}
        />
        {sp.photo === "ok" && <p className="notice">Photo enregistrée.</p>}
        {sp.photo === "retiree" && <p className="notice">Photo retirée.{p?.google_picture_url ? " Celle de ton compte Google s'affiche à la place." : ""}</p>}
        {sp.photo === "lourd" && <p className="error">Image trop lourde. Essaie une autre photo.</p>}
        {sp.photo === "format" && <p className="error">Envoie une photo JPEG, PNG ou WebP.</p>}
        {p?.google_picture_url && !p.avatar_path && <p className="small muted">C'est la photo de ton compte Google. Tu peux en mettre une autre.</p>}
      <form action={saveSettings}>
        <label>Nom affiché</label>
        <input name="display_name" defaultValue={p?.display_name ?? ""} />
        <label>WhatsApp</label>
        <input name="whatsapp" defaultValue={p?.whatsapp ?? ""} inputMode="tel" />
        {whatsappApiReady() ? (
          <label className="check"><input type="checkbox" name="whatsapp_alerts" defaultChecked={p?.whatsapp_alerts} /> Recevoir mes ventes et décisions sur WhatsApp</label>
        ) : (
          <input type="hidden" name="whatsapp_alerts" value={p?.whatsapp_alerts ? "on" : ""} />
        )}
        <label htmlFor="shop_slug">Adresse de ta boutique</label>
        <div className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
          <span className="small muted">{siteUrl().replace(/^https?:\/\//, "")}/boutique/</span>
          <input id="shop_slug" name="shop_slug" defaultValue={p?.shop_slug ?? ""} placeholder="ton-nom" style={{ flex: 1 }} />
        </div>
        {p?.shop_slug && <p className="small"><a href={`/boutique/${p.shop_slug}`} target="_blank" rel="noreferrer">Voir ma boutique</a></p>}
        <label htmlFor="shop_intro">Présentation de ta boutique (facultatif, écrite par toi)</label>
        <textarea id="shop_intro" name="shop_intro" rows={3} maxLength={600} defaultValue={p?.shop_intro ?? ""} />
        <button type="submit" style={{ marginTop: 12 }}>Enregistrer</button>
      </form>
      </div>

      <WhatsAppFollowUps userId={user.id} note={sp.wa} />

      <form action={savePasswordAction} className="card" id="mot-de-passe">
        <h2>Mot de passe</h2>
        <p className="small muted">
          {p?.has_password ? "Tu peux te connecter avec ton e-mail et ce mot de passe. Change-le ici." : "Ajoute un mot de passe pour te connecter aussi sans Google."}
        </p>
        {sp.mdp === "ok" && <p className="notice">C'est enregistré.</p>}
        <label htmlFor="password">Nouveau mot de passe</label>
        <input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required />
        <label htmlFor="password2">Encore une fois</label>
        <input id="password2" name="password2" type="password" autoComplete="new-password" minLength={8} required />
        <button type="submit" style={{ marginTop: 12 }}>Enregistrer le mot de passe</button>
        <p className="small muted" style={{ marginTop: 10 }}>Changer de mot de passe déconnecte tes autres appareils.</p>
      </form>

      <form action={logoutEverywhere} className="card">
        <h2>Appareils connectés</h2>
        <p className="small muted">Un téléphone perdu ou un ordinateur partagé ? Déconnecte ton compte de partout, puis reconnecte-toi ici.</p>
        <button type="submit" className="secondary">Me déconnecter de tous les appareils</button>
      </form>

      <div className="card">
        <h2>Alertes Telegram</h2>
        {p?.telegram_chat_id ? (
          <p>Ton Telegram est relié. Tu reçois tes ventes et les décisions à prendre.</p>
        ) : (
          <p>
            Ouvre {bot ? <a href={`https://t.me/${bot}?start=${p?.telegram_link_code}`}>le bot Maketia</a> : "le bot Maketia"} et envoie{" "}
            <code>/start {p?.telegram_link_code}</code>.
          </p>
        )}
      </div>

      <form action={setDirectory} className="card" id="vitrine">
        <h2>Vitrine Maketia</h2>
        <p className="muted">Fais apparaître tes produits en vente sur la page Découvrir de Maketia, classés par ventes réelles. Les produits masqués n'y apparaissent jamais.</p>
        <label className="check"><input type="checkbox" name="in_directory" defaultChecked={p?.in_directory} /> Montrer mes produits dans la vitrine</label>
        <button type="submit" style={{ marginTop: 12 }}>Enregistrer</button>
      </form>

      <div className="card" id="cles">
        <h2>Clés d'accès</h2>
        <p className="muted">Connecte-toi avec ton empreinte ou ton visage, sans mot de passe ni code. La clé reste dans ton téléphone.</p>
        {passkeys.length > 0 && (
          <ul>
            {passkeys.map((k) => (
              <li key={k.id} className="row">
                {k.name ?? "Clé d'accès"} <span className="small muted">ajoutée le {new Date(k.created_at).toLocaleDateString("fr-FR")}</span>
                <form action={deletePasskey}><input type="hidden" name="id" value={k.id} /><button type="submit" className="secondary">Retirer</button></form>
              </li>
            ))}
          </ul>
        )}
        <PasskeyAdd />
      </div>

      <TrackingForm
        metaPixelId={p?.meta_pixel_id ?? null}
        hasMetaToken={!!p?.has_meta_token}
        tiktokPixelId={p?.tiktok_pixel_id ?? null}
        hasTiktokToken={!!p?.has_tiktok_token}
        googleTagId={p?.google_tag_id ?? null}
        googleAdsConversion={p?.google_ads_conversion ?? null}
      />

      <AiAccess keys={keys.map((k) => ({ id: k.id, name: k.name, hint: k.hint, createdAt: iso(k.created_at)!, lastUsedAt: iso(k.last_used_at) }))} />

      <details className="card">
        <summary><b>Option avancée : utiliser mon propre compte Paystack</b></summary>
        <p className="small muted">
          Seulement si tu as déjà un compte Paystack. L'argent arrive alors directement sur ton compte Paystack, et tu règles la commission
          Maketia à part.
        </p>
        <form action={savePaystackKey}>
          <label>Clé secrète Paystack (sk_test_… ou sk_live_…)</label>
          <input name="paystack_secret" type="password" autoComplete="off" required />
          <button type="submit" style={{ marginTop: 12 }}>Relier mon compte Paystack</button>
        </form>
        <p className="small muted">Dans Paystack, règle l'adresse du webhook sur <code>{siteUrl()}/api/webhooks/paystack</code>.</p>
      </details>
    </div>
  );
}
