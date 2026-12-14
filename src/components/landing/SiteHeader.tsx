import Link from "next/link";
import { Logo } from "./Art.tsx";
import { MobileMenu } from "./MobileMenu.tsx";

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
        <Link className="button cta" href="/inscription">Commencer</Link>
        <span className="lang-sm" aria-label="Langue : français">Fr</span>
        <MobileMenu links={LINKS} />
      </div>
    </header>
  );
}
