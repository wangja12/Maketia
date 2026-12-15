"use client";
// Petite fenêtre de questions : assistant IA de la page de vente, ou tuteur IA d'une formation.
// Elle se présente toujours comme une IA, et propose d'écrire au créateur quand elle ne sait pas.
import { useState } from "react";
import { FaCommentDots, FaWhatsapp, FaXmark } from "react-icons/fa6";

export function AiChat({ endpoint, productId, lessonId, title, intro, whatsappHref }: {
  endpoint: "/api/vendeur" | "/api/tuteur";
  productId: string;
  lessonId?: string | null;
  title: string;
  intro: string;
  whatsappHref?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [question, setQuestion] = useState("");
  const [items, setItems] = useState<{ q: string; a: string; handoff: boolean }[]>([]);
  async function ask() {
    const q = question.trim();
    if (q.length < 2 || busy) return;
    setBusy(true);
    setQuestion("");
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, lessonId, question: q, history: items.map((it: { q: string; a: string }) => ({ q: it.q, a: it.a })) }),
      });
      const data = await res.json().catch(() => ({}));
      setItems((x) => [...x, { q, a: data.answer ?? data.error ?? "Pas de réponse. Réessaie.", handoff: !!data.handoff || !res.ok }]);
    } catch {
      setItems((x) => [...x, { q, a: "Pas de connexion. Réessaie.", handoff: false }]);
    }
    setBusy(false);
  }
  if (!open) {
    return (
      <button type="button" className="aichat-fab" onClick={() => setOpen(true)}>
        <FaCommentDots aria-hidden /> {title}
      </button>
    );
  }
  return (
    <section className="aichat" aria-label={title}>
      <header>
        <b>{title}</b> <span className="aichat-badge">IA</span>
        <button type="button" className="aichat-close" aria-label="Fermer" onClick={() => setOpen(false)}><FaXmark aria-hidden /></button>
      </header>
      <div className="aichat-body" aria-live="polite">
        <p className="aichat-a">{intro}</p>
        {items.map((it, i) => (
          <div key={i}>
            <p className="aichat-q">{it.q}</p>
            <p className="aichat-a">{it.a}</p>
            {it.handoff && whatsappHref && (
              <a className="aichat-wa" href={`${whatsappHref}${encodeURIComponent(it.q)}`} target="_blank" rel="noreferrer"><FaWhatsapp aria-hidden /> Demander au créateur</a>
            )}
          </div>
        ))}
        {busy && <p className="aichat-a muted">…</p>}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); void ask(); }}>
        <input value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={500} placeholder="Ta question" aria-label="Ta question" />
        <button type="submit" disabled={busy}>Envoyer</button>
      </form>
      <p className="aichat-note">Réponses écrites par une IA à partir des informations du créateur. Elles peuvent se tromper.</p>
    </section>
  );
}
