import Link from "next/link";
import { ConsentLink } from "./ConsentBanner.tsx";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="cols">
        <div className="col-produit">
          <h4>Produit</h4>
          <ul>
            <li><Link href="/#fonctionnalites">Pages de vente</Link></li>
            <li><Link href="/#fonctionnalites">Paiement Mobile Money</Link></li>
            <li><Link href="/#fonctionnalites">Livraison automatique</Link></li>
            <li><Link href="/#fonctionnalites">Formations en ligne</Link></li>
            <li><Link href="/#fonctionnalites">Tests de pages</Link></li>
            <li><Link href="/#fonctionnalites">Relances</Link></li>
            <li><Link href="/#fonctionnalites">Alertes Telegram</Link></li>
          </ul>
        </div>
        <div>
          <h4>Ressources</h4>
          <ul>
            <li><Link href="/decouvrir">Découvrir des produits</Link></li>
            <li><Link href="/ressources">Ressources gratuites</Link></li>
            <li><Link href="/astuces">Astuces</Link></li>
            <li><Link href="/ia">Piloter avec ton IA</Link></li>
            <li><Link href="/tarifs#questions">Questions fréquentes</Link></li>
            <li><Link href="/mes-achats">Mes achats</Link></li>
          </ul>
        </div>
        <div>
          <h4>Info</h4>
          <ul>
            <li><Link href="/tarifs">Tarifs</Link></li>
            <li><Link href="/inscription">Créer un compte</Link></li>
            <li><Link href="/connexion">Connexion</Link></li>
          </ul>
        </div>
        <div>
          <h4>Légal</h4>
          <ul>
            <li><Link href="/mentions-legales">Mentions légales</Link></li>
            <li><Link href="/confidentialite">Politique de confidentialité</Link></li>
            <li><Link href="/conditions">Conditions générales</Link></li>
            <li><ConsentLink /></li>
          </ul>
        </div>
      </div>
      <p className="copy">© {new Date().getFullYear()} Maketia. Tous droits réservés</p>
    </footer>
  );
}
