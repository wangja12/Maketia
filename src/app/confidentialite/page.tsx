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
        <li><b>Messages WhatsApp au sujet de ta commande</b> : si tu donnes ton numéro au paiement et que le créateur a relié son WhatsApp, il peut t'écrire à ce numéro au sujet de cette commande (paiement non terminé ou échoué, merci après l'achat ; 2 messages au plus), depuis son propre numéro, par une passerelle que Maketia héberge. Pour éviter ces messages, ne donne pas ton numéro. Réponds STOP pour que ça s'arrête ; ton numéro est alors gardé dans une liste d'opposition pour ne plus t'écrire.</li>
        <li><b>Vérification d'identité des vendeurs</b> : avant le premier versement, une photo de la pièce d'identité du vendeur. Elle reste privée, n'est vue que par Maketia et sert seulement à vérifier que l'argent va au bon titulaire.</li>
        <li><b>Protection des fichiers achetés</b> : chaque PDF téléchargé porte, sur chaque page, le nom ou l'adresse e-mail de l'acheteur, la date et la fin du numéro de commande. Chaque téléchargement est noté avec sa date, le type d'appareil et l'adresse IP (le créateur voit la date et le type d'appareil, jamais l'adresse IP). Pour décourager le partage illégal et servir de preuve en cas de litige.</li>
        <li><b>Visiteurs</b> : un identifiant anonyme gardé sur l'appareil et des statistiques de lecture (pages vues, profondeur de lecture, clics). Pour afficher toujours la même version d'une page et mesurer celle qui fonctionne le mieux.</li>
        <li><b>Mesure des publicités, seulement avec ton accord</b> : les pixels de Meta (Facebook, Instagram), TikTok et Google, de Maketia et du créateur dont tu visites la page, enregistrent les pages vues, le début du paiement et l'achat (produit et montant). À l'achat, la vente leur est aussi envoyée depuis notre serveur avec ton e-mail et ton numéro hachés (transformés en code illisible), ton adresse IP et ton navigateur ; l'adresse IP et le navigateur sont ensuite effacés chez nous. Pour savoir quelles publicités amènent des acheteurs.</li>
      </ul>
      <p>Les données ne sont jamais vendues. Sans ton accord dans le bandeau, aucun pixel publicitaire ne se charge et rien n'est envoyé aux régies.</p>
      <h2>Durée de conservation</h2>
      <ul>
        <li>Compte créateur : tant que le compte est ouvert, puis 1 an.</li>
        <li>Commandes : 10 ans, pour les obligations comptables.</li>
        <li>Statistiques de visite : 13 mois.</li>
        <li>Liens de connexion : 15 minutes.</li>
        <li>Pièce d'identité d'un vendeur : tant que le compte est ouvert, puis effacée.</li>
      </ul>
      <h2>Prestataires et transferts hors de Côte d'Ivoire</h2>
      <p>
        Certains prestataires sont situés hors de Côte d'Ivoire : hébergement (Vercel, États-Unis), base de données (Neon), stockage des
        fichiers (Vercel Blob), vidéo (Mux), rédaction des pages par l'IA (Google, API Gemini), alertes (Telegram) et, avec ton accord, mesure des publicités (Meta, TikTok, Google).
        Le paiement est traité par GeniusPay. Comme le prévoit la loi n° 2013-450, ces transferts sont soumis à l'autorisation préalable
        de l'ARTCI.
      </p>
      <h2 id="cookies">Cookies et mesure d'audience</h2>
      <ul>
        <li><b>Nécessaires</b> : le cookie de session (mk_session) pour rester connecté, et l'identifiant de visiteur (mk_vid) pour afficher la même version d'une page à chaque visite.</li>
        <li><b>Mesure d'audience</b> : des statistiques de lecture anonymes servent à comparer les versions d'une page ; l'outil Umami, qui ne dépose pas de cookie et ne suit pas d'un site à l'autre, ne se charge qu'avec ton accord.</li>
        <li><b>Publicité</b> : avec ton accord seulement, les pixels de Meta (cookies _fbp, _fbc), TikTok (_ttp) et Google (_ga, _gcl) se chargent pour mesurer l'efficacité des publicités. Ces régies peuvent suivre ta navigation selon leurs propres règles. Si tu refuses, aucun de ces cookies n'est déposé. Tu peux changer d'avis à tout moment : <ConsentLink />.</li>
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
