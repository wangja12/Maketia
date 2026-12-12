import { serverClient } from "@/lib/supabase/server.ts";
import { savePaystackKey, saveSettings } from "../actions.ts";
import { siteUrl } from "@/lib/env.ts";

export default async function Settings() {
  const supabase = await serverClient();
  const { data: auth } = await supabase.auth.getUser();
  const { data: p } = await supabase
    .from("profiles")
    .select("display_name, whatsapp, payout_phone, payout_operator, telegram_chat_id, telegram_link_code, payment_mode, commission_bps, is_platform_owner")
    .eq("id", auth.user!.id)
    .single();
  const bot = process.env.TELEGRAM_BOT_USERNAME;

  return (
    <div className="narrow">
      <h1>Réglages</h1>

      <form action={saveSettings} className="card">
        <h2>Mon profil</h2>
        <label>Nom affiché</label>
        <input name="display_name" defaultValue={p?.display_name ?? ""} />
        <label>WhatsApp</label>
        <input name="whatsapp" defaultValue={p?.whatsapp ?? ""} />
        <label>Numéro Mobile Money pour recevoir tes gains</label>
        <input name="payout_phone" defaultValue={p?.payout_phone ?? ""} placeholder="07 07 00 00 00" />
        <label>Opérateur</label>
        <select name="payout_operator" defaultValue={p?.payout_operator ?? ""}>
          <option value="">Choisir</option>
          <option value="wave">Wave</option>
          <option value="orange">Orange Money</option>
          <option value="mtn">MTN MoMo</option>
          <option value="moov">Moov Money</option>
        </select>
        <button type="submit" style={{ marginTop: 12 }}>Enregistrer</button>
      </form>

      <div className="card">
        <h2>Encaissement</h2>
        <p>
          Mode actuel :{" "}
          <b>
            {p?.payment_mode === "platform"
              ? "compte Paystack de la plateforme"
              : p?.payment_mode === "subaccount"
                ? "partage automatique Paystack"
                : "ton propre compte Paystack"}
          </b>
          . Commission Maketia : {((p?.commission_bps ?? 700) / 100).toString().replace(".", ",")} %.
        </p>
        <p className="small muted">
          Avec ton propre compte Paystack, l'argent de tes ventes arrive directement chez toi. Paystack accepte en Côte d'Ivoire les
          entreprises en démarrage : pièce d'identité, justificatif de domicile et compte Mobile Money ou bancaire au même nom.
        </p>
        <form action={savePaystackKey}>
          <label>Clé secrète Paystack (sk_test_… ou sk_live_…)</label>
          <input name="paystack_secret" type="password" autoComplete="off" required />
          <p className="small muted">Elle est vérifiée auprès de Paystack, puis chiffrée. Elle ne s'affiche plus jamais ensuite.</p>
          <button type="submit">Relier mon compte Paystack</button>
        </form>
        <p className="small muted">
          Dans Paystack, règle l'adresse du webhook sur <code>{siteUrl()}/api/webhooks/paystack</code>.
        </p>
      </div>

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
    </div>
  );
}
