import Link from "next/link";
import { LogoMark } from "@/components/landing/Art.tsx";

export function SiteFooter() {
  return (
    <footer className="footer">
      <div className="container" style={{ paddingTop: 0, paddingBottom: 0 }}>
        <div className="grid4">
          <div>
            <Link href="/" style={{ display: "inline-flex", alignItems: "center", gap: 10, fontWeight: 800, color: "var(--text)" }}><LogoMark size={30} /> Maketia</Link>
            <p style={{ marginTop: 12 }}>Vends tes produits digitaux en Mobile Money, depuis ton téléphone.</p>
          </div>
          <div>
            <h4>Produit</h4>
            <ul>
              <li><Link href="/#fonctionnalites">Fonctionnalités</Link></li>
              <li><Link href="/#tarifs">Tarifs</Link></li>
              <li><Link href="/#comment">Comment ça marche</Link></li>
            </ul>
          </div>
          <div>
            <h4>Aide</h4>
            <ul>
              <li><Link href="/#faq">Questions fréquentes</Link></li>
              <li><Link href="/mes-achats">Mes achats</Link></li>
            </ul>
          </div>
          <div>
            <h4>Compte</h4>
            <ul>
              <li><Link href="/connexion">Connexion</Link></li>
              <li><Link href="/connexion">Créer mon espace</Link></li>
            </ul>
          </div>
          <div>
            <h4>Légal</h4>
            <ul>
              <li><Link href="/conditions">Conditions</Link></li>
              <li><Link href="/confidentialite">Confidentialité</Link></li>
            </ul>
          </div>
        </div>
        <div className="bottom">
          <span>© {new Date().getFullYear()} Maketia · Abidjan</span>
          <span>Paiements en FCFA · Wave · Orange Money · MTN · Moov · Carte</span>
        </div>
      </div>
    </footer>
  );
}
