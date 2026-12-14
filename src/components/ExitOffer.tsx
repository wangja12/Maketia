"use client";
import { useEffect, useRef, useState } from "react";
import { FaXmark } from "react-icons/fa6";
import { formatXof } from "@/lib/core/money.ts";

export type ExitOfferData = { title: string; pitch: string | null; priceXof: number; href: string };

/**
 * Offre au visiteur qui s'en va sans acheter. Une seule fois par produit et par semaine sur cet appareil.
 * Ordinateur : la souris quitte la page par le haut. Téléphone : le visiteur a lu une bonne partie de la page
 * puis remonte d'un coup vers le haut. Jamais pendant le paiement, jamais avant 15 secondes de lecture.
 */
export function ExitOffer({ productId, offer, disabled, openNow }: { productId: string; offer: ExitOfferData; disabled?: boolean; openNow?: boolean }) {
  const [open, setOpen] = useState(!!openNow);
  const shown = useRef(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const key = `mk_depart_${productId}`;

  useEffect(() => {
    if (disabled || openNow) return;
    try {
      const last = Number(window.localStorage.getItem(key) ?? 0);
      if (Date.now() - last < 7 * 86_400_000) return;
    } catch {}
    const start = Date.now();
    let deepest = 0;
    let lastY = window.scrollY;
    let lastT = Date.now();

    function trigger() {
      if (shown.current || Date.now() - start < 15_000) return;
      // Pas pendant la saisie au paiement.
      const active = document.activeElement;
      if (active && active.closest("form")) return;
      shown.current = true;
      try {
        window.localStorage.setItem(key, String(Date.now()));
      } catch {}
      setOpen(true);
    }
    function onMouseOut(e: MouseEvent) {
      if (!e.relatedTarget && e.clientY <= 0) trigger();
    }
    function onScroll() {
      const h = document.documentElement;
      const y = window.scrollY;
      deepest = Math.max(deepest, (y + window.innerHeight) / h.scrollHeight);
      const now = Date.now();
      const speed = (lastY - y) / Math.max(1, now - lastT); // px/ms vers le haut
      if (deepest > 0.45 && y < h.scrollHeight * 0.15 && speed > 1.5) trigger();
      lastY = y;
      lastT = now;
    }
    document.addEventListener("mouseout", onMouseOut);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      document.removeEventListener("mouseout", onMouseOut);
      window.removeEventListener("scroll", onScroll);
    };
  }, [disabled, openNow, key]);

  useEffect(() => {
    if (!open) return;
    dialogRef.current?.querySelector<HTMLElement>("a,button")?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open) return null;
  return (
    <div className="exit-scrim" role="presentation" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
      <div className="exit-box" role="dialog" aria-modal="true" aria-labelledby="exit-title" ref={dialogRef}>
        <button type="button" className="exit-close" aria-label="Fermer" onClick={() => setOpen(false)}>
          <FaXmark aria-hidden />
        </button>
        <p className="exit-over">Avant de partir</p>
        <h2 id="exit-title">{offer.title}</h2>
        {offer.pitch && <p className="exit-pitch">{offer.pitch}</p>}
        <p className="exit-price">{formatXof(offer.priceXof)}</p>
        <a className="button big exit-go" href={offer.href}>Voir cette offre</a>
        <button type="button" className="link-plain exit-no" onClick={() => setOpen(false)}>Non merci</button>
      </div>
    </div>
  );
}
