"use client";
import { useActionState } from "react";
import { reportFile } from "./report-actions.ts";

/** Petit formulaire replié sous chaque fichier : l'acheteur signale un problème en deux gestes. */
export function ReportFile({ reference, fileId }: { reference: string; fileId: string }) {
  const [state, action, pending] = useActionState(reportFile, { done: false, error: null });
  if (state.done) return <p className="small muted file-report-done">Merci, c'est signalé. Le vendeur et Maketia vont vérifier ce fichier.</p>;
  return (
    <details className="file-help file-report">
      <summary>Signaler un problème</summary>
      <form action={action}>
        <input type="hidden" name="reference" value={reference} />
        <input type="hidden" name="file_id" value={fileId} />
        <label className="small" htmlFor={`raison-${fileId}`}>Qu'est-ce qui ne va pas ?</label>
        <select id={`raison-${fileId}`} name="reason" required defaultValue="">
          <option value="" disabled>Choisis</option>
          <option value="virus">Mon antivirus l'a bloqué, ou mon appareil se comporte bizarrement</option>
          <option value="faux">Ce n'est pas ce qui était annoncé</option>
          <option value="installation">Il ne s'ouvre pas ou ne s'installe pas</option>
          <option value="autre">Autre chose</option>
        </select>
        <textarea name="message" rows={2} maxLength={1000} placeholder="Ce que tu as vu (facultatif)" aria-label="Ce que tu as vu (facultatif)" />
        <button type="submit" className="button secondary small" disabled={pending}>{pending ? "Envoi…" : "Envoyer le signalement"}</button>
        {state.error && <p className="small" role="alert">{state.error}</p>}
      </form>
    </details>
  );
}
