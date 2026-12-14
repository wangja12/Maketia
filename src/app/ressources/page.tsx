import type { Metadata } from "next";
import { SiteFooter } from "@/components/SiteFooter.tsx";
import { SiteHeader } from "@/components/landing/SiteHeader.tsx";

export const metadata: Metadata = {
  title: "Ressources gratuites",
  description: "Guides et modèles gratuits pour créer et vendre ton premier produit digital : couvertures d'e-book, visuels pour tes réseaux, page de vente, idées de produits.",
  alternates: { canonical: "/ressources" },
};

// Fichiers générés par scripts/ressources/generer.py (contenus originaux Maketia).
const ITEMS = [
  { slug: "lancer-en-7-jours", kind: "Guide", title: "Lance ton premier produit en 7 jours", meta: "PDF · 2 pages" },
  { slug: "idees-de-produits", kind: "Guide", title: "12 idées de produits digitaux", meta: "PDF · 3 pages" },
  { slug: "page-de-vente-claire", kind: "Guide", title: "La page de vente claire, bloc par bloc", meta: "PDF · 2 pages" },
  { slug: "verifications-avant-lancement", kind: "Liste", title: "15 vérifications avant de lancer", meta: "PDF · 3 pages" },
  { slug: "couvertures-ebook", kind: "Modèle Canva", title: "3 couvertures d'e-book", meta: "PDF · 3 modèles" },
  { slug: "visuels-reseaux", kind: "Modèle Canva", title: "4 visuels pour annoncer ton produit", meta: "PDF · 4 modèles carrés" },
  { slug: "mise-en-page-ebook", kind: "Modèle Canva", title: "Mise en page d'e-book", meta: "PDF · 5 pages" },
];

export default function RessourcesPage() {
  return (
    <>
      <div className="header-wrap"><SiteHeader /></div>
      <main className="page-head-wrap">
        <header className="page-head">
          <h1>Ressources gratuites</h1>
          <p>Des guides et des modèles pour créer et vendre ton premier produit. Gratuits, sans inscription.</p>
          <p className="tip">Pour un modèle : dans Canva, choisis « Importer », puis le fichier PDF. Les textes restent modifiables.</p>
        </header>
        <ul className="res-grid">
          {ITEMS.map((r) => (
            <li key={r.slug}>
              <a href={`/ressources/${r.slug}.pdf`} download className="res-card">
                <img src={`/ressources/apercus/${r.slug}.jpg`} alt="" width={480} height={680} loading="lazy" />
                <span className="kind">{r.kind}</span>
                <b>{r.title}</b>
                <span className="meta">{r.meta}</span>
                <span className="dl">Télécharger</span>
              </a>
            </li>
          ))}
        </ul>
      </main>
      <SiteFooter />
    </>
  );
}
