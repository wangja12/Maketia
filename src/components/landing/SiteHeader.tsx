import Link from "next/link";
import { Logo } from "./Art.tsx";

const LINKS = [
  { href: "/#pourquoi", label: "Pourquoi Maketia ?" },
  { href: "/#fonctionnalites", label: "Fonctionnalités" },
  { href: "/tarifs", label: "Tarifs" },
  { href: "/tarifs#questions", label: "Questions" },
];

export function SiteHeader() {
  return (
    <header className="site-header">
      <Logo />
      <nav aria-label="Menu principal" className="nav-desktop">
        {LINKS.map((l) => <Link key={l.href} href={l.href}>{l.label}</Link>)}
      </nav>
      <div className="right">
        <Link className="login" href="/connexion">Connexion</Link>
        <Link className="button cta" href="/connexion">Commencer</Link>
        {/* Menu du téléphone : s'ouvre sans JavaScript. */}
        <details className="nav-mobile">
          <summary aria-label="Ouvrir le menu">
            <span /><span /><span />
          </summary>
          <nav aria-label="Menu">
            {LINKS.map((l) => <Link key={l.href} href={l.href}>{l.label}</Link>)}
            <Link href="/connexion">Connexion</Link>
          </nav>
        </details>
      </div>
    </header>
  );
}
