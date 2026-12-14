import { currentUser } from "@/lib/auth/index.ts";
import { iso, one, q } from "@/lib/db/index.ts";
import { AiAccess } from "./AiAccess.tsx";
import { TrackingForm } from "./TrackingForm.tsx";
import { connectPayoutAction, savePasswordAction, savePaystackKey, saveSettings } from "../actions.ts";
import { siteUrl } from "@/lib/env.ts";

const OPERATORS = [
  { value: "wave", label: "Wave" },
  { value: "orange", label: "Orange Money" },
  { value: "mtn", label: "MTN MoMo" },
  { value: "moov", label: "Moov Money" },
];

export default async function Settings({ searchParams }: { searchParams: Promise<{ versement?: string; mdp?: string }> }) {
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
  }>`
    select display_name, whatsapp, payout_name, payout_phone, payout_operator, payout_status, payout_error,
           telegram_chat_id, telegram_link_code, payment_mode, commission_bps,
           meta_pixel_id, meta_capi_token_enc is not null as has_meta_token, tiktok_pixel_id, tiktok_token_enc is not null as has_tiktok_token,
           google_tag_id, google_ads_conversion, shop_slug, shop_intro, password_hash is not null as has_password
    from profiles where id = ${user.id}`;
  const keys = await q<{ id: string; name: string; hint: string; created_at: unknown; last_used_at: unknown }>`
    select id, name, hint, created_at, last_used_at from api_tokens
    where creator_id = ${user.id} and revoked_at is null order by created_at desc`;
  const bot = process.env.TELEGRAM_BOT_USERNAME;
  const commission = ((p?.commission_bps ?? 700) / 100).toString().replace(".", ",");

  return (
    <div className="narrow">
      <h1>Réglages</h1>

      <div className="card">
        <h2>Recevoir mes gains</h2>
        <p>
          Donne simplement ton numéro Mobile Money. À chaque vente, ta part ({100 - Number(commission.replace(",", "."))} %) t'est versée sur
          ce numéro ; Maketia garde {commission} %.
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

      <form action={saveSettings} className="card">
        <h2>Mon profil</h2>
        <label>Nom affiché</label>
        <input name="display_name" defaultValue={p?.display_name ?? ""} />
        <label>WhatsApp</label>
        <input name="whatsapp" defaultValue={p?.whatsapp ?? ""} />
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
