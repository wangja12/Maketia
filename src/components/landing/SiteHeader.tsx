import Link from "next/link";
import { Logo } from "./Art.tsx";

export function SiteHeader() {
  return (
    <header className="site-header">
      <Logo />
      <nav aria-label="Menu principal">
        <Link href="/#pourquoi">Pourquoi Maketia ?</Link>
        <Link href="/#fonctionnalites">Fonctionnalités</Link>
        <Link href="/tarifs">Tarifs</Link>
        <Link href="/tarifs#questions">Questions</Link>
      </nav>
      <div className="right">
        <Link className="login" href="/connexion">Connexion</Link>
        <Link className="button cta" href="/connexion">Commencer</Link>
        <span className="lang">Fr<small>v</small></span>
      </div>
    </header>
  );
}
