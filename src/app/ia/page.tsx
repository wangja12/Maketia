import Link from "next/link";
import type { Metadata } from "next";
import { SiteFooter } from "@/components/SiteFooter.tsx";
import { SiteHeader } from "@/components/landing/SiteHeader.tsx";

export const metadata: Metadata = {
  title: "Pilote ta boutique avec ton IA",
  description: "Branche Claude ou ChatGPT sur Maketia grâce au MCP : ton IA crée tes produits, écrit tes pages de vente et lit tes chiffres sur simple demande.",
  alternates: { canonical: "/ia" },
};

// Exemples tirés des outils réellement proposés par le serveur MCP de Maketia (src/lib/services/mcp-tools.ts).
const ASKS = [
  "Crée un produit “Guide du budget familial” à 5 000 FCFA.",
  "Écris une nouvelle page de vente pour ce guide, angle Transformation.",
  "Ajoute un module “Les bases” à ma formation, avec trois leçons.",
  "Quelle page de mon guide vend le plus ce mois-ci ?",
  "Mets la page gagnante seule en ligne et mets les autres en pause.",
  "Passe le prix de mon guide à 7 000 FCFA.",
];

export default function IaPage() {
  return (
    <>
      <div className="header-wrap"><SiteHeader /></div>
      <main className="page-head-wrap">
        <header className="page-head">
          <h1>Ton IA pilote ta boutique</h1>
          <p>Grâce au MCP, Claude ou ChatGPT se branche sur Maketia. Demande-lui en français, elle le fait pour toi.</p>
        </header>
        <section className="ia-asks">
          <h2>Ce que tu peux lui demander</h2>
          <ul>{ASKS.map((a) => <li key={a}>« {a} »</li>)}</ul>
        </section>
        <section className="ia-steps">
          <h2>La brancher en 3 étapes</h2>
          <ol>
            <li>Dans ton tableau de bord, ouvre Réglages puis « Connecter ton IA ».</li>
            <li>Crée une adresse et copie-la.</li>
            <li>Dans Claude : Personnaliser › Connecteurs › + Ajouter › « Ajouter un connecteur personnalisé ». Colle l'adresse. Ça marche même avec un compte gratuit.</li>
          </ol>
          <p className="muted small">Les pages écrites par ton IA arrivent en pause : personne ne les voit tant que tu ne les as pas validées. Tu peux retirer son accès à tout moment.</p>
          <Link className="button" href="/inscription">Créer mon compte</Link>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
