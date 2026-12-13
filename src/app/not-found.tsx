import Link from "next/link";
import { SiteHeader } from "@/components/landing/SiteHeader.tsx";
import { SiteFooter } from "@/components/SiteFooter.tsx";

export const metadata = { title: "Page introuvable", robots: { index: false } };

export default function NotFound() {
  return (
    <>
      <div className="header-wrap"><SiteHeader /></div>
      <main className="notfound">
        <p className="notfound-code" aria-hidden="true">404</p>
        <h1>Cette page n'existe pas ou n'est plus en ligne</h1>
        <p className="lead">Le lien est peut-être incomplet, ou le créateur a retiré son produit de la vente.</p>
        <div className="notfound-actions">
          <Link className="button big" href="/">Retour à l'accueil</Link>
          <Link className="button secondary big" href="/mes-achats">Retrouver mes achats</Link>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
