import Link from "next/link";
import { LegalPage, V } from "@/components/Legal.tsx";
import { EDITEUR as E, HEBERGEUR as H } from "@/lib/legal.ts";

export const metadata = {
  title: "Mentions légales",
  description: "Éditeur, hébergeur et informations légales du site Maketia.",
  alternates: { canonical: "/mentions-legales" },
};

export default function MentionsLegales() {
  return (
    <LegalPage title="Mentions légales">
      <p>
        Ces informations sont publiées conformément à la loi n° 2013-546 du 30 juillet 2013 relative aux transactions électroniques en
        Côte d'Ivoire.
      </p>
      <h2>Éditeur du site</h2>
      <ul>
        <li>Nom ou raison sociale : <V v={E.nom} hint="nom de la société ou ton nom" /></li>
        <li>Forme juridique : <V v={E.forme} hint="SARL, SAS, entreprise individuelle…" /></li>
        <li>Capital social : <V v={E.capital} hint="montant, si société" /></li>
        <li>RCCM : <V v={E.rccm} hint="numéro au registre du commerce" /></li>
        <li>Numéro de compte contribuable : <V v={E.ncc} hint="NCC" /></li>
        <li>Siège : <V v={E.adresse} hint="adresse complète" /></li>
        <li>E-mail : <V v={E.email} hint="adresse de contact" /></li>
        <li>Téléphone : <V v={E.telephone} hint="numéro de contact" /></li>
        <li>Directeur de la publication : <V v={E.directeurPublication} hint="nom et prénom" /></li>
      </ul>
      <h2>Hébergeur</h2>
      <p>
        {H.nom}, {H.adresse}, <a href={H.site} rel="noopener noreferrer">{H.site.replace("https://", "")}</a>.
      </p>
      <h2>Données personnelles</h2>
      <p>
        Le traitement des données personnelles est décrit dans la <Link href="/confidentialite">politique de confidentialité</Link>.
        Déclaration auprès de l'ARTCI : <V v={E.declarationArtci} hint="numéro du récépissé" />.
      </p>
      <h2>Propriété intellectuelle</h2>
      <p>
        Le nom Maketia, le site et son code appartiennent à l'éditeur. Les produits, textes et images publiés par les créateurs restent leur
        propriété et sous leur responsabilité.
      </p>
      <h2>Conditions</h2>
      <p>
        L'utilisation du site est soumise aux <Link href="/conditions">conditions générales d'utilisation et de vente</Link>.
      </p>
    </LegalPage>
  );
}
