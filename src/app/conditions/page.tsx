import Link from "next/link";
import { LegalPage, V } from "@/components/Legal.tsx";
import { EDITEUR as E } from "@/lib/legal.ts";

export const metadata = {
  title: "Conditions générales d'utilisation et de vente",
  description: "Les règles d'utilisation de Maketia pour les créateurs et les acheteurs.",
  alternates: { canonical: "/conditions" },
};

export default function Conditions() {
  return (
    <LegalPage title="Conditions générales d'utilisation et de vente">
      <h2>1. Objet</h2>
      <p>
        Maketia, édité par <V v={E.nom} hint="nom de l'éditeur" /> (voir les <Link href="/mentions-legales">mentions légales</Link>), permet à
        des créateurs de vendre des produits numériques et des formations en ligne, et à des acheteurs d'y accéder après paiement. Les
        présentes conditions s'appliquent à toute personne qui utilise le site.
      </p>
      <h2>2. Compte créateur</h2>
      <p>
        Le créateur ouvre un compte avec une adresse e-mail valide. Il est responsable de l'accès à son compte et des informations qu'il
        fournit, notamment le numéro Mobile Money qui reçoit ses gains. Maketia peut suspendre un compte qui enfreint ces conditions ou la loi.
      </p>
      <h2>3. Contenus publiés par les créateurs</h2>
      <p>
        Le créateur est seul responsable des produits qu'il vend et des textes de ses pages, y compris ceux rédigés avec l'aide de l'IA ou à
        partir d'un modèle. Il s'engage à ne publier ni témoignage inventé, ni promesse de gain, ni chiffre de résultat non vérifiable, ni
        contenu dont il ne détient pas les droits, ni contenu illicite. Maketia peut retirer une page qui ne respecte pas ces règles.
      </p>
      <h2>4. Prix et paiement</h2>
      <p>
        Les prix sont affichés en francs CFA (FCFA), toutes taxes comprises lorsque le créateur y est assujetti. Le paiement se fait par
        Mobile Money (Wave, Orange Money, MTN, Moov) ou par carte, via un prestataire de paiement agréé. Maketia ne conserve aucune donnée
        de carte. Le formule Démarrage est gratuite ; Maketia perçoit une commission de 7 % sur chaque vente, et les frais du moyen de paiement sont retirés de la part du vendeur, comme indiqué sur la page Tarifs.
      </p>
      <h2>5. Livraison et accès</h2>
      <p>
        Après confirmation du paiement, l'acheteur reçoit par e-mail son accès : un lien de téléchargement ou un espace de formation. L'accès
        est personnel. Le partage ou la revente des contenus est interdit. Les liens de téléchargement expirent et le nombre de
        téléchargements est limité.
      </p>
      <h2>6. Rétractation et remboursement</h2>
      <p>
        Un contenu numérique livré immédiatement ne peut en principe pas faire l'objet d'un droit de rétractation une fois l'accès ouvert,
        conformément à la loi n° 2016-412 du 15 juin 2016 relative à la consommation. Chaque créateur indique sa garantie sur sa page de
        vente ; les demandes de remboursement lui sont adressées, et Maketia aide à leur traitement.
      </p>
      <h2>7. Disponibilité et responsabilité</h2>
      <p>
        Maketia fait de son mieux pour que le service reste disponible et sûr, sans pouvoir garantir une absence totale d'interruption.
        Maketia n'est pas responsable du contenu des produits vendus par les créateurs.
      </p>
      <h2>8. Données personnelles</h2>
      <p>
        Les données sont traitées comme décrit dans la <Link href="/confidentialite">politique de confidentialité</Link>, conformément à la loi
        n° 2013-450 du 19 juin 2013.
      </p>
      <h2>9. Droit applicable et litiges</h2>
      <p>
        Ces conditions sont soumises au droit ivoirien. En cas de litige, une solution amiable est recherchée d'abord ; à défaut, les
        tribunaux d'Abidjan sont compétents.
      </p>
      <h2>10. Contact</h2>
      <p>Pour toute question : <V v={E.email} hint="adresse e-mail de contact" />.</p>
    </LegalPage>
  );
}
