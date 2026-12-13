"use client";
import Link from "next/link";
import { useRef } from "react";

/** Menu du téléphone : se ferme dès qu'on choisit un lien. */
export function MobileMenu({ links }: { links: { href: string; label: string }[] }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const close = () => ref.current?.removeAttribute("open");
  return (
    <details className="nav-mobile" ref={ref}>
      <summary aria-label="Ouvrir le menu">
        <span /><span /><span />
      </summary>
      <nav aria-label="Menu">
        {links.map((l) => <Link key={l.href} href={l.href} onClick={close}>{l.label}</Link>)}
        <Link href="/connexion" onClick={close}>Connexion</Link>
      </nav>
    </details>
  );
}
