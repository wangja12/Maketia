// Aperçu de l'espace créateur tel qu'un compte tout neuf le voit (aucune donnée inventée : zéro produit, zéro vente).
// Visible seulement sur les adresses de prévisualisation Vercel, jamais en production.
import { notFound } from "next/navigation";
import { demoPagesAllowed } from "@/lib/demo/allowed.ts";
import { DashShell } from "../../tableau-de-bord/DashShell.tsx";
import { HomeView } from "../../tableau-de-bord/HomeView.tsx";
import { greeting } from "../../tableau-de-bord/greeting.ts";

export const metadata = { title: "Aperçu d'un compte neuf", robots: { index: false, follow: false } };

export default function NewAccountPreview() {
  if (process.env.VERCEL_ENV !== "preview" && !demoPagesAllowed()) return notFound();
  return (
    <DashShell email="compte-neuf" name="Créateur" shopUrl={null} preview="/tableau-de-bord">
      <p className="notice small" style={{ marginTop: 0 }}>Aperçu : ce que voit un créateur juste après son inscription.</p>
      <HomeView
        greeting={greeting()}
        name="Créateur"
        payoutReady={false}
        totalRevenue={0}
        revenue7={0}
        clients={0}
        shopUrl={null}
        decisions={[]}
        top={[]}
        hasProducts={false}
        actions={[]}
        steps={[
          { key: "produit", label: "Ajouter un produit", hint: "Maketia écrit la page de vente pour toi.", done: false, href: "#" },
          { key: "vente", label: "Mettre un produit en vente", hint: "Un clic sur « Publier » dans la fiche du produit.", done: false, href: "#" },
          { key: "numero", label: "Ajouter ton numéro Mobile Money", hint: "Pour recevoir tes gains.", done: false, href: "#" },
          { key: "boutique", label: "Créer ta boutique", hint: "Une adresse qui montre tous tes produits.", done: false, href: "#" },
          { key: "partage", label: "Partager ton lien", hint: "Sur WhatsApp, TikTok ou Facebook.", done: false, href: "#" },
          { key: "premiere", label: "Faire ta première vente", hint: "Elle apparaîtra dans Ventes avec son reçu vérifié.", done: false, href: "#" },
        ]}
      />
    </DashShell>
  );
}
