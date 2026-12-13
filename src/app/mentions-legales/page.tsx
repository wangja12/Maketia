import Link from "next/link";
import { LegalPage, Opt, V } from "@/components/Legal.tsx";
import { EDITEUR as E, HEBERGEUR as H, enNomPropre } from "@/lib/legal.ts";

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
        <li>
          {enNomPropre() ? "Éditeur (personne physique)" : "Raison sociale"} : <V v={E.nom} hint="nom et prénoms" />
        </li>
        <Opt label="Forme juridique" v={E.forme} />
        <Opt label="Capital social" v={E.capital} />
        <Opt label="RCCM" v={E.rccm} />
        <Opt label="Numéro de compte contribuable" v={E.ncc} />
        {E.adresse ? <li>Siège : {E.adresse}</li> : <li>Ville : <V v={E.ville} hint="ville" />, Côte d'Ivoire</li>}
        <li>E-mail : <V v={E.email} hint="e-mail de contact" /></li>
        <Opt label="Téléphone" v={E.telephone} />
        <li>Directeur de la publication : <V v={E.directeurPublication ?? E.nom} hint="nom et prénoms" /></li>
      </ul>
      <h2>Hébergeur</h2>
      <p>
        {H.nom}, {H.adresse}, <a href={H.site} rel="noopener noreferrer">{H.site.replace("https://", "")}</a>.
      </p>
      <h2>Données personnelles</h2>
      <p>
        Le traitement des données personnelles est décrit dans la <Link href="/confidentialite">politique de confidentialité</Link>.
        {E.declarationArtci ? <> Référence ARTCI : {E.declarationArtci}.</> : null}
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
