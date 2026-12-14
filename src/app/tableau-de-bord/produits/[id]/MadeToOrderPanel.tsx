// Réglages « sur mesure » d'un produit : prénom écrit dans le livre, ou création automatique depuis le fichier de l'acheteur.
import { CREATION_KINDS, type CreationSettings, type Personalization } from "@/lib/core/made-to-order.ts";
import { deliverByHand, retryCreation, saveMadeToOrder } from "../../made-to-order-actions.ts";

export interface JobRow {
  id: string;
  status: string;
  step: string;
  error: string | null;
  reference: string;
  buyer_email: string;
  created_at: string | Date;
}

const STATUS: Record<string, string> = {
  queued: "En attente",
  running: "En cours",
  done: "Livrée",
  delivered: "Livrée à la main",
  failed: "À livrer à la main",
};

export function MadeToOrderPanel(props: {
  productId: string;
  personalization: Personalization | null;
  creation: CreationSettings | null;
  hasKey: boolean;
  nameFields: number | null;
  jobs: JobRow[];
}) {
  const { personalization: p, creation: c } = props;
  const failed = props.jobs.filter((j) => j.status === "failed");
  return (
    <section className="card" id="sur-mesure">
      <h2>Produit sur mesure</h2>
      <form action={saveMadeToOrder} className="stack">
        <input type="hidden" name="id" value={props.productId} />

        <label className="row">
          <input type="checkbox" name="personal_on" defaultChecked={!!p} /> Demander un prénom au paiement et l'écrire dans mon PDF
        </label>
        <label htmlFor="personal_label">Question posée à l'acheteur</label>
        <input id="personal_label" name="personal_label" defaultValue={p?.label ?? "Prénom de l'enfant"} maxLength={60} />
        <p className="small muted">
          Dans ton PDF, ajoute un champ de texte nommé <b>prenom</b> partout où le prénom doit apparaître (prenom2, prenom_page5… pour
          les suivants). Canva, Word et la plupart des éditeurs PDF savent le faire. Maketia écrit le prénom dans ces champs à chaque
          téléchargement.
          {p && props.nameFields !== null && (
            <> {props.nameFields > 0 ? <b> Ton PDF en contient {props.nameFields}.</b> : <b> Aucun champ « prenom » trouvé dans ton PDF pour l'instant.</b>}</>
          )}
        </p>

        <label htmlFor="creation_kind">Création automatique après paiement</label>
        <select id="creation_kind" name="creation_kind" defaultValue={c?.kind ?? ""}>
          <option value="">Aucune</option>
          {Object.entries(CREATION_KINDS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <p className="small muted">{CREATION_KINDS.visit_video.hint} Bientôt : la photo de l'enfant transformée en illustration.</p>
        <label htmlFor="creation_input_label">Ce que l'acheteur joint</label>
        <input id="creation_input_label" name="creation_input_label" defaultValue={c?.inputLabel ?? "Le plan de ta maison (PDF ou image)"} maxLength={80} />
        <label htmlFor="creation_instruction">Ta consigne (facultatif)</label>
        <textarea id="creation_instruction" name="creation_instruction" rows={2} maxLength={600} defaultValue={c?.instruction ?? ""} placeholder="Exemple : style moderne, lumière de fin d'après-midi, jardin tropical" />

        <label htmlFor="gemini_key">Ta clé Gemini {props.hasKey ? "(enregistrée)" : ""}</label>
        <input id="gemini_key" name="gemini_key" type="password" autoComplete="off" placeholder={props.hasKey ? "Laisse vide pour garder la clé actuelle" : "Colle ta clé de Google AI Studio"} />
        <p className="small muted">
          Chaque création est payée par ta clé, chez Google. Pour une visite vidéo, compte environ 2 100 FCFA (6 images et 6 plans
          filmés de 8 secondes, soit une visite de 48 secondes), et un compte Gemini avec facturation activée. Fixe ton prix en conséquence.
        </p>
        {props.hasKey && <label className="row"><input type="checkbox" name="gemini_remove" /> Retirer ma clé</label>}
        <button type="submit">Enregistrer</button>
      </form>

      {props.jobs.length > 0 && (
        <>
          <h3>Commandes sur mesure{failed.length ? ` · ${failed.length} à livrer à la main` : ""}</h3>
          <ul className="mto-jobs">
            {props.jobs.map((j) => (
              <li key={j.id}>
                <div>
                  <b>{STATUS[j.status] ?? j.status}</b> · {j.buyer_email} · <span className="small muted">{new Date(j.created_at).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Africa/Abidjan" })}</span>
                  {j.status === "failed" && j.error && <p className="small error">{j.error}</p>}
                </div>
                {j.status === "failed" && (
                  <div className="row">
                    <a className="button secondary" href={`/api/commande/plan/${j.id}`}>Plan de l'acheteur</a>
                    <form action={retryCreation}><input type="hidden" name="job" value={j.id} /><button className="secondary" type="submit">Relancer</button></form>
                    <form action={deliverByHand} className="row">
                      <input type="hidden" name="job" value={j.id} />
                      <input name="link" type="url" required placeholder="Lien de ta livraison (https://…)" aria-label="Lien de ta livraison" />
                      <button type="submit">Marquer comme livrée</button>
                    </form>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
