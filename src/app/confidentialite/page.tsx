import Link from "next/link";
import { LegalPage, V } from "@/components/Legal.tsx";
import { ConsentLink } from "@/components/ConsentBanner.tsx";
import { EDITEUR as E } from "@/lib/legal.ts";

export const metadata = {
  title: "Politique de confidentialité",
  description: "Quelles données Maketia collecte, pourquoi, combien de temps, et comment exercer tes droits.",
  alternates: { canonical: "/confidentialite" },
};

export default function Privacy() {
  return (
    <LegalPage title="Politique de confidentialité">
      <p>
        Cette politique explique comment <V v={E.nom} hint="nom de l'éditeur" /> traite les données personnelles sur Maketia, conformément
        à la loi n° 2013-450 du 19 juin 2013 relative à la protection des données à caractère personnel. L'autorité de contrôle est l'ARTCI
        (Autorité de Régulation des Télécommunications/TIC de Côte d'Ivoire).
        {E.declarationArtci ? <> Référence ARTCI : {E.declarationArtci}.</> : null}
      </p>
      <h2>Responsable du traitement</h2>
      <p>
        <V v={E.nom} hint="nom et prénoms" />, {E.adresse ?? <><V v={E.ville} hint="ville" />, Côte d'Ivoire</>}, joignable à{" "}
        <V v={E.email} hint="e-mail de contact" />.
      </p>
      <h2>Données collectées et pourquoi</h2>
      <ul>
        <li><b>Créateurs</b> : adresse e-mail, nom, numéro Mobile Money, produits déposés. Pour ouvrir le compte, publier les pages et verser les gains.</li>
        <li><b>Acheteurs</b> : nom, adresse e-mail, numéro de téléphone (facultatif), achats. Pour livrer le produit, envoyer le reçu et une relance si le paiement n'est pas terminé.</li>
        <li><b>Visiteurs</b> : un identifiant anonyme gardé sur l'appareil et des statistiques de lecture (pages vues, profondeur de lecture, clics). Pour afficher toujours la même version d'une page et mesurer celle qui fonctionne le mieux.</li>
      </ul>
      <p>Les données ne sont jamais vendues ni utilisées pour de la publicité.</p>
      <h2>Durée de conservation</h2>
      <ul>
        <li>Compte créateur : tant que le compte est ouvert, puis 1 an.</li>
        <li>Commandes : 10 ans, pour les obligations comptables.</li>
        <li>Statistiques de visite : 13 mois.</li>
        <li>Liens de connexion : 15 minutes.</li>
      </ul>
      <h2>Prestataires et transferts hors de Côte d'Ivoire</h2>
      <p>
        Certains prestataires sont situés hors de Côte d'Ivoire : hébergement (Vercel, États-Unis), base de données (Neon), stockage des
        fichiers (Vercel Blob), vidéo (Mux), envoi des e-mails (Resend), rédaction des pages par l'IA (Google, API Gemini), alertes (Telegram).
        Le paiement est traité par GeniusPay. Comme le prévoit la loi n° 2013-450, ces transferts sont soumis à l'autorisation préalable
        de l'ARTCI.
      </p>
      <h2 id="cookies">Cookies et mesure d'audience</h2>
      <ul>
        <li><b>Nécessaires</b> : le cookie de session (mk_session) pour rester connecté, et l'identifiant de visiteur (mk_vid) pour afficher la même version d'une page à chaque visite.</li>
        <li><b>Mesure d'audience</b> : des statistiques de lecture anonymes servent à comparer les versions d'une page ; l'outil Umami, qui ne dépose pas de cookie et ne suit pas d'un site à l'autre, ne se charge qu'avec ton accord. Si tu refuses, plus rien n'est mesuré. Tu peux changer d'avis à tout moment : <ConsentLink />.</li>
      </ul>
      <h2>Sécurité</h2>
      <p>
        Connexion chiffrée (HTTPS) obligatoire, clés des prestataires gardées uniquement côté serveur, clés de paiement des créateurs
        chiffrées, liens de téléchargement temporaires et sauvegardes chaque nuit.
      </p>
      <h2>Tes droits</h2>
      <p>
        Tu peux demander l'accès, la rectification, la suppression de tes données ou t'opposer à leur traitement en écrivant à{" "}
        <V v={E.email} hint="e-mail de contact" />. Une réponse est donnée sous un mois. Tu peux aussi saisir l'ARTCI.
      </p>
      <p>Voir aussi les <Link href="/mentions-legales">mentions légales</Link> et les <Link href="/conditions">conditions</Link>.</p>
    </LegalPage>
  );
}
