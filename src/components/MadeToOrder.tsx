"use client";
// Produits faits sur commande, côté acheteur : l'exemple de visite, le fichier à joindre et le prénom à écrire dans le livre.
import { useState } from "react";
import { FaCircleCheck, FaPaperclip } from "react-icons/fa6";

export const DEMO_VISITS = [
  { video: "/demos/visite/visite-1.mp4", poster: "/demos/visite/visite-1.jpg", plan: "/demos/visite/plan-1.jpg" },
  { video: "/demos/visite/visite-2.mp4", poster: "/demos/visite/visite-2.jpg", plan: "/demos/visite/plan-2.jpg" },
];

/** Exemple réel : le plan de départ et la visite créée à partir de lui. La vidéo ne se charge qu'au clic. */
export function DemoVisit({ index = 0 }: { index?: number }) {
  const d = DEMO_VISITS[index % DEMO_VISITS.length];
  return (
    <figure className="mto-demo">
      <div className="mto-demo-row">
        <img src={d.plan} alt="Plan de maison de départ" width={480} height={270} loading="lazy" />
        <video src={d.video} poster={d.poster} controls muted playsInline preload="none" width={640} height={360} />
      </div>
      <figcaption>Exemple : le plan envoyé, puis la visite créée à partir de lui.</figcaption>
    </figure>
  );
}

/** Envoi du fichier de l'acheteur avant le paiement. Le jeton reçu est joint à la commande. */
export function OrderFile({ productId, label, onToken }: { productId: string; label: string; onToken: (token: string | null) => void }) {
  const [state, setState] = useState<{ busy: boolean; name: string; error: string }>({ busy: false, name: "", error: "" });
  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    onToken(null);
    if (!file) return setState({ busy: false, name: "", error: "" });
    if (file.size > 4 * 1024 * 1024) return setState({ busy: false, name: "", error: "Fichier trop lourd : 4 Mo au maximum. Une photo du plan suffit." });
    setState({ busy: true, name: "", error: "" });
    const fd = new FormData();
    fd.set("productId", productId);
    fd.set("file", file);
    const res = await fetch("/api/commande/fichier", { method: "POST", body: fd }).catch(() => null);
    const data = (await res?.json().catch(() => ({}))) as { token?: string; name?: string; error?: string } | undefined;
    if (data?.token) {
      onToken(data.token);
      setState({ busy: false, name: data.name ?? file.name, error: "" });
    } else {
      setState({ busy: false, name: "", error: data?.error ?? "L'envoi n'a pas abouti. Réessaie." });
    }
  }
  return (
    <div className="mto-file">
      <label htmlFor="mto-file">{label}</label>
      <input id="mto-file" className="mto-input" type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" onChange={pick} disabled={state.busy} />
      <label className="mto-drop" htmlFor="mto-file">
        {state.name ? <FaCircleCheck aria-hidden className="mto-ok" /> : <FaPaperclip aria-hidden />}
        <span>{state.busy ? "Envoi…" : state.name ? `${state.name} est joint` : "Choisir un PDF ou une image"}</span>
      </label>
      {state.error && <p className="small error" role="alert">{state.error}</p>}
    </div>
  );
}
