import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter.tsx";
import { SiteHeader } from "@/components/landing/SiteHeader.tsx";

export const metadata = { title: "Confidentialité · Maketia" };

export default function Privacy() {
  return (
    <>
      <SiteHeader />
      <main className="container narrow">
        <p><Link href="/">← Maketia</Link></p>
        <h1>Politique de confidentialité</h1>
        <p className="notice">Version de travail, à faire relire par un juriste avant l'ouverture publique.</p>
        <h2>Données collectées</h2>
        <ul>
          <li>Créateurs : adresse e-mail, nom, numéro Mobile Money pour les versements, produits déposés.</li>
          <li>Acheteurs : nom, adresse e-mail, numéro de téléphone facultatif, historique d'achat.</li>
          <li>Visiteurs : un identifiant anonyme et des statistiques de lecture des pages de vente.</li>
        </ul>
        <h2>Utilisation</h2>
        <p>
          Ces données servent à livrer les achats, verser les gains, envoyer une relance après un paiement non terminé, et mesurer quelle page
          de vente fonctionne le mieux. Elles ne sont pas vendues.
        </p>
        <h2>Prestataires</h2>
        <p>Hébergement et base de données (Vercel, Neon), stockage des fichiers (Vercel Blob), paiement (GeniusPay, Paystack), vidéo (Mux), e-mails (Resend), rédaction des pages (API Gemini de Google), alertes (Telegram).</p>
        <h2>Tes droits</h2>
        <p>Tu peux demander l'accès, la correction ou la suppression de tes données en écrivant au support.</p>
      </main>
      <SiteFooter />
    </>
  );
}
