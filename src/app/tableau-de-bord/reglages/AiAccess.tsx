"use client";
// « Connecter ton IA » : créer une clé (montrée une seule fois), voir et retirer ses clés.

import { useState, useTransition } from "react";
import { createAiKey, revokeAiKey } from "./ia-actions.ts";

export interface AiKeyRow {
  id: string;
  name: string;
  hint: string;
  createdAt: string;
  lastUsedAt: string | null;
}

const day = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });

export function AiAccess({ keys }: { keys: AiKeyRow[] }) {
  const [name, setName] = useState("Claude");
  const [made, setMade] = useState<{ key: string; url: string } | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();

  function create(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setCopied(false);
    start(async () => {
      const r = await createAiKey(name);
      if (r.ok) setMade({ key: r.key, url: r.url });
      else setError(r.error);
    });
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="card" id="ia">
      <h2>Connecter ton IA</h2>
      <p>
        Branche Claude, ChatGPT ou une autre IA sur Maketia. Elle peut lire tes produits, écrire de nouvelles pages de vente (jusqu'à
        12 par produit, même en code sur mesure) et lire leurs statistiques.
      </p>
      <p className="small muted">
        Les pages de ton IA arrivent en pause : personne ne les voit tant que tu ne les as pas mises en test. Ton IA ne peut ni supprimer
        un produit, ni toucher à tes paiements.
      </p>

      {made ? (
        <div className="notice" role="status">
          <p style={{ marginTop: 0 }}>
            <b>Voici l'adresse de ton IA.</b> Copie-la maintenant : elle ne sera plus affichée. Garde-la pour toi, car elle donne accès à tes
            produits.
          </p>
          <code style={{ display: "block", wordBreak: "break-all", padding: 8 }}>{made.url}</code>
          <div className="row" style={{ marginTop: 8 }}>
            <button type="button" onClick={() => copy(made.url)}>{copied ? "Adresse copiée" : "Copier l'adresse"}</button>
            <button type="button" className="secondary" onClick={() => setMade(null)}>J'ai fini</button>
          </div>
          <ol className="small" style={{ marginBottom: 0 }}>
            <li>Dans Claude : Personnaliser, Connecteurs, + Ajouter, « Ajouter un connecteur personnalisé ». Colle l'adresse, choisis « Sans connexion », puis Ajouter. Un compte gratuit accepte un connecteur personnalisé.</li>
            <li>Dans ChatGPT (mode développeur activé) : ajoute un connecteur avec cette adresse, sans authentification.</li>
            <li>Ensuite, demande par exemple : « Écris une nouvelle page de vente pour mon produit, angle Transformation ».</li>
          </ol>
        </div>
      ) : (
        <form onSubmit={create}>
          <label htmlFor="ia-name">Nom de la clé (pour la reconnaître)</label>
          <input id="ia-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
          <button type="submit" disabled={pending} style={{ marginTop: 12 }}>{pending ? "Création…" : "Créer une adresse pour mon IA"}</button>
          {error && <p className="error" role="alert">{error}</p>}
        </form>
      )}

      {keys.length > 0 && (
        <table className="mq-table" style={{ marginTop: 16 }}>
          <thead>
            <tr><th>Clé</th><th>Créée le</th><th>Dernier usage</th><th></th></tr>
          </thead>
          <tbody>
            {keys.map((k) => (
              <tr key={k.id}>
                <td>{k.name} <span className="small muted">{k.hint}…</span></td>
                <td>{day(k.createdAt)}</td>
                <td>{k.lastUsedAt ? day(k.lastUsedAt) : "jamais"}</td>
                <td>
                  <button type="button" className="secondary" disabled={pending} onClick={() => start(() => revokeAiKey(k.id))}>Retirer</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
