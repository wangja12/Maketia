import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="cols">
        <div>
          <h4>Produit</h4>
          <ul>
            <li><Link href="/#fonctionnalites">Pages de vente</Link></li>
            <li><Link href="/#fonctionnalites">Paiement Mobile Money</Link></li>
            <li><Link href="/#fonctionnalites">Livraison automatique</Link></li>
            <li><Link href="/#fonctionnalites">Formations en ligne</Link></li>
          </ul>
        </div>
        <div>
          <h4>&nbsp;</h4>
          <ul>
            <li><Link href="/#fonctionnalites">Tests de pages</Link></li>
            <li><Link href="/#fonctionnalites">Relances</Link></li>
            <li><Link href="/#fonctionnalites">Alertes Telegram</Link></li>
          </ul>
        </div>
        <div>
          <h4>Ressources</h4>
          <ul>
            <li><Link href="/tarifs#questions">Questions fréquentes</Link></li>
            <li><Link href="/mes-achats">Mes achats</Link></li>
          </ul>
        </div>
        <div>
          <h4>Info</h4>
          <ul>
            <li><Link href="/tarifs">Tarifs</Link></li>
            <li><Link href="/connexion">Connexion</Link></li>
          </ul>
        </div>
        <div>
          <h4>Légal</h4>
          <ul>
            <li><Link href="/confidentialite">Politique de confidentialité</Link></li>
            <li><Link href="/conditions">Conditions d'utilisation</Link></li>
          </ul>
        </div>
      </div>
      <p className="copy">© Maketia. Tous droits réservés</p>
    </footer>
  );
}
