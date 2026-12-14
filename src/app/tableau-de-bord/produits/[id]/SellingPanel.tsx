// « Vendre plus » : les outils repris de Chariow, rangés dans des volets repliés pour garder la page courte.
import { DELAYS, MAX_FIELDS, TRIGGERS, type CheckoutField, type Trigger } from "@/lib/core/selling.ts";
import { formatXof } from "@/lib/core/money.ts";
import { addAutomation, addCampaign, deleteAutomation, deleteCampaign, saveSelling, toggleAutomation } from "../../selling-actions.ts";
import { CopyButton } from "../../affiliation/CopyButton.tsx";

export interface SellingProduct {
  id: string;
  slugUrl: string;
  price_xof: number;
  sale_price_xof: number | null;
  sale_ends_at: string | Date | null;
  sale_renew_days: number | null;
  banner: { text?: string; untilSaleEnd?: boolean; endsAt?: string | null } | null;
  sales_limit: number | null;
  sales_count_display: string;
  unlisted: boolean;
  after_purchase: string | null;
  fields: CheckoutField[];
  sold: number;
}

export interface CampaignRow { id: string; name: string; code: string; visits: number; sales: number; revenue: number }
export interface AutomationRow { id: string; trigger: Trigger; delay_hours: number; subject: string; body: string; active: boolean; sent: number }
export interface RecentSale { reference: string; buyer_email: string; amount_xof: number; paid_at: string | Date; answers: Record<string, string> | null; source: string | null }

const day = (d: string | Date | null) => (d ? new Date(d).toISOString().slice(0, 10) : "");

export function SellingPanel({ p, campaigns, automations, sales }: { p: SellingProduct; campaigns: CampaignRow[]; automations: AutomationRow[]; sales: RecentSale[] }) {
  const bannerMode = p.banner?.untilSaleEnd ? "sale" : p.banner?.endsAt ? "date" : "none";
  return (
    <section className="card" id="vendre-plus">
      <h2>Vendre plus</h2>
      <form action={saveSelling} className="sell-form">
        <input type="hidden" name="id" value={p.id} />

        <details open={!!p.sale_price_xof}>
          <summary>Prix promo et bannière</summary>
          <div className="sell-grid">
            <label>Prix promo (FCFA)<input name="sale_price" inputMode="numeric" defaultValue={p.sale_price_xof ?? ""} placeholder={`Moins de ${p.price_xof}`} /></label>
            <label>Jusqu'au<input name="sale_ends_at" type="date" defaultValue={day(p.sale_ends_at)} /></label>
            <label>Puis recommencer pour (jours)<input name="sale_renew_days" inputMode="numeric" defaultValue={p.sale_renew_days ?? ""} placeholder="0 = non" /></label>
          </div>
          <p className="small muted">Le prix normal apparaît barré à côté. Sans date, la promo dure jusqu'à ce que tu l'enlèves.</p>
          <label>Message de la bannière (en haut de ta page)<input name="banner_text" maxLength={140} defaultValue={p.banner?.text ?? ""} placeholder="Exemple : -30 % jusqu'à dimanche seulement" /></label>
          <div className="sell-grid">
            <label>Compte à rebours
              <select name="banner_until" defaultValue={bannerMode}>
                <option value="none">Aucun</option>
                <option value="sale">Jusqu'à la fin du prix promo</option>
                <option value="date">Jusqu'à une date</option>
              </select>
            </label>
            <label>Date de fin<input name="banner_ends_at" type="date" defaultValue={day(p.banner?.endsAt ?? null)} /></label>
          </div>
        </details>

        <details open={!!p.sales_limit || p.unlisted || p.sales_count_display !== "hidden"}>
          <summary>Places, visibilité et nombre de ventes</summary>
          <div className="sell-grid">
            <label>Nombre de places (vide = illimité)<input name="sales_limit" inputMode="numeric" defaultValue={p.sales_limit ?? ""} /></label>
            <label>Nombre de ventes affiché
              <select name="sales_count_display" defaultValue={p.sales_count_display}>
                <option value="hidden">Masqué</option>
                <option value="rounded">Arrondi (500+ acheteurs)</option>
                <option value="exact">Exact</option>
              </select>
            </label>
          </div>
          <p className="small muted">{p.sold} vente{p.sold > 1 ? "s" : ""} à ce jour. Le nombre affiché est toujours le vrai, et n'apparaît qu'à partir de 10 ventes.</p>
          <label className="row"><input type="checkbox" name="unlisted" defaultChecked={p.unlisted} /> Masquer de ma boutique (visible seulement avec le lien)</label>
        </details>

        <details open={p.fields.length > 0}>
          <summary>Questions au paiement</summary>
          {Array.from({ length: MAX_FIELDS }, (_, i) => {
            const f = p.fields[i];
            return (
              <div className="sell-field" key={i}>
                <input name={`field_${i + 1}_label`} maxLength={80} defaultValue={f?.label ?? ""} placeholder={i === 0 ? "Exemple : Ton numéro WhatsApp" : "Autre question (facultatif)"} aria-label={`Question ${i + 1}`} />
                <select name={`field_${i + 1}_type`} defaultValue={f?.type ?? "text"} aria-label={`Type de réponse ${i + 1}`}>
                  <option value="text">Texte</option>
                  <option value="tel">Téléphone</option>
                  <option value="email">E-mail</option>
                </select>
                <label className="row small"><input type="checkbox" name={`field_${i + 1}_required`} defaultChecked={f?.required ?? false} /> Obligatoire</label>
              </div>
            );
          })}
          <p className="small muted">Les réponses arrivent dans ton alerte de vente et dans « Dernières ventes » plus bas.</p>
        </details>

        <details open={!!p.after_purchase}>
          <summary>Message après achat</summary>
          <textarea name="after_purchase" rows={4} maxLength={2000} defaultValue={p.after_purchase ?? ""} placeholder={"Merci {prenom} ! Commence par la page 3.\nUne question ? Écris-moi sur WhatsApp."} />
          <p className="small muted">Affiché sur la page d'accès et dans l'e-mail. Balises : {"{prenom}"}, {"{produit}"}, {"{email}"}, {"{lien}"}. Les liens https deviennent cliquables.</p>
        </details>

        <button type="submit">Enregistrer</button>
      </form>

      <details open={campaigns.length > 0}>
        <summary>Liens de campagne</summary>
        <p className="small muted">Un lien par pub ou par réseau : tu vois combien de visites et de ventes chacun apporte.</p>
        {campaigns.length > 0 && (
          <table className="sell-table">
            <thead><tr><th>Campagne</th><th>Visites</th><th>Ventes</th><th></th></tr></thead>
            <tbody>
              {campaigns.map((c) => (
                <tr key={c.id}>
                  <td><b>{c.name}</b><br /><CopyButton text={`${p.slugUrl}?src=${c.code}`} label="Copier le lien" /></td>
                  <td>{c.visits}</td>
                  <td>{c.sales}{c.revenue ? <><br /><span className="small muted">{formatXof(c.revenue)}</span></> : null}</td>
                  <td>
                    <form action={deleteCampaign}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="campaign" value={c.id} /><button className="link-plain small" type="submit">Retirer</button></form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <form action={addCampaign} className="row sell-add">
          <input type="hidden" name="id" value={p.id} />
          <input name="name" maxLength={60} required placeholder="Exemple : Pub TikTok décembre" aria-label="Nom de la campagne" />
          <button type="submit" className="secondary">Créer le lien</button>
        </form>
      </details>

      <details open={automations.length > 0}>
        <summary>Messages automatiques</summary>
        <p className="small muted">Un e-mail envoyé tout seul à l'acheteur, au bon moment. Le lien vers son accès ou vers ta page est ajouté automatiquement.</p>
        {automations.length > 0 && (
          <ul className="sell-autos">
            {automations.map((a) => (
              <li key={a.id}>
                <div>
                  <b>{a.subject}</b>
                  <span className="small muted"> · {TRIGGERS[a.trigger].label}, {DELAYS.find((d) => d.hours === a.delay_hours)?.label ?? `${a.delay_hours} h après`} · {a.sent} envoyé{a.sent > 1 ? "s" : ""}{a.active ? "" : " · en pause"}</span>
                </div>
                <div className="row">
                  <form action={toggleAutomation}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="automation" value={a.id} /><button className="link-plain small" type="submit">{a.active ? "Mettre en pause" : "Reprendre"}</button></form>
                  <form action={deleteAutomation}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="automation" value={a.id} /><button className="link-plain small" type="submit">Supprimer</button></form>
                </div>
              </li>
            ))}
          </ul>
        )}
        <form action={addAutomation} className="sell-form">
          <input type="hidden" name="id" value={p.id} />
          <div className="sell-grid">
            <label>Quand
              <select name="trigger" defaultValue="paid">
                {Object.entries(TRIGGERS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
            </label>
            <label>Délai
              <select name="delay_hours" defaultValue="24">
                {DELAYS.map((d) => <option key={d.hours} value={d.hours}>{d.label}</option>)}
              </select>
            </label>
          </div>
          <label>Objet<input name="subject" maxLength={150} required placeholder="Exemple : {prenom}, as-tu bien commencé ?" /></label>
          <label>Message<textarea name="body" rows={3} maxLength={3000} required placeholder={"Bonjour {prenom},\nJe voulais savoir si {produit} t'aide déjà…"} /></label>
          <button type="submit" className="secondary">Ajouter ce message</button>
        </form>
      </details>

      {sales.length > 0 && (
        <details>
          <summary>Dernières ventes</summary>
          <ul className="sell-sales">
            {sales.map((s) => (
              <li key={s.reference}>
                <b>{s.buyer_email}</b> · {formatXof(s.amount_xof)} · <span className="small muted">{new Date(s.paid_at).toLocaleDateString("fr-FR", { timeZone: "Africa/Abidjan" })}{s.source ? ` · ${s.source}` : ""}</span>
                {s.answers && <span className="small"> — {Object.entries(s.answers).map(([k, v]) => `${k} : ${v}`).join(" · ")}</span>}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
