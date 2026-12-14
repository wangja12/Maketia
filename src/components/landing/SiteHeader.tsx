import Link from "next/link";
import { Logo } from "./Art.tsx";
import { MobileMenu } from "./MobileMenu.tsx";

const LINKS = [
  { href: "/#fonctionnalites", label: "Fonctionnalités" },
  { href: "/ia", label: "Ton IA" },
  { href: "/ressources", label: "Ressources" },
  { href: "/astuces", label: "Astuces" },
  { href: "/tarifs", label: "Tarifs" },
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
        <MobileMenu links={LINKS} />
      </div>
    </header>
  );
}
