"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";

/** Menu du téléphone : panneau qui glisse depuis la droite, fermé par la croix, le fond, Échap ou un lien. */
export function MobileMenu({ links }: { links: { href: string; label: string }[] }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const close = () => ref.current?.removeAttribute("open");
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <details className="nav-mobile" ref={ref}>
      <summary aria-label="Ouvrir le menu">
        <span /><span /><span />
      </summary>
      <nav aria-label="Menu">
        <button type="button" className="close" aria-label="Fermer le menu" onClick={close}>
          <svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /></svg>
        </button>
        {links.map((l) => <Link key={l.href} href={l.href} onClick={close}>{l.label}</Link>)}
        <Link href="/connexion" onClick={close}>Connexion</Link>
        <Link href="/inscription" onClick={close} className="button">Créer mon compte</Link>
      </nav>
    </details>
  );
}
