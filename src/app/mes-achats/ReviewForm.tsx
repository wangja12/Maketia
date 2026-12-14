"use client";
import { useState, useTransition } from "react";
import { FaStar } from "react-icons/fa6";
import { saveReview } from "./actions.ts";

/** Formulaire d'avis d'un acheteur, sous un achat payé. */
export function ReviewForm({ reference, initial }: { reference: string; initial: { rating: number | null; body: string; name: string; exists: boolean } }) {
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState<number | null>(initial.rating);
  const [body, setBody] = useState(initial.body);
  const [name, setName] = useState(initial.name);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  if (!open) {
    return (
      <button type="button" className="link-btn small" onClick={() => setOpen(true)}>
        {initial.exists ? "Modifier mon avis" : "Laisser un avis"}
      </button>
    );
  }
  return (
    <form
      className="review-form"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await saveReview({ reference, rating: rating ?? 0, body, name });
          setMsg(r.ok ? { ok: true, text: "Merci, ton avis est publié sur la page du produit." } : { ok: false, text: r.error });
        });
      }}
    >
      <fieldset className="review-stars">
        <legend className="small">Ta note</legend>
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className={rating && n <= rating ? "on" : ""}>
            <input type="radio" name="note" value={n} checked={rating === n} onChange={() => setRating(n)} />
            <FaStar aria-hidden />
            <span className="sr-only">{n} étoile{n > 1 ? "s" : ""}</span>
          </label>
        ))}
      </fieldset>
      <label className="small" htmlFor={`avis-${reference}`}>Ton avis</label>
      <textarea id={`avis-${reference}`} rows={4} maxLength={800} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Ce que le produit t'a apporté, ce qui pourrait être mieux…" />
      <label className="small" htmlFor={`nom-${reference}`}>Nom affiché</label>
      <input id={`nom-${reference}`} maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
      <p className="small muted" style={{ margin: 0 }}>Ton e-mail et ton numéro ne sont jamais affichés. Ton avis porte la mention « Achat vérifié ».</p>
      {msg && <p className={msg.ok ? "small ok" : "small error"} role="status">{msg.text}</p>}
      <div className="row">
        <button type="submit" className="button" disabled={pending}>{pending ? "Envoi…" : "Publier mon avis"}</button>
        <button type="button" className="secondary" onClick={() => setOpen(false)}>Fermer</button>
      </div>
    </form>
  );
}
