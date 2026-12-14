// Aperçu interne de la page de remerciement après paiement (données d'exemple). 404 en production.
// ?type=course pour une formation ; ?offre=1 pour afficher l'offre après achat ; ?maketia=1 pour l'offre Maketia (après celle du créateur).
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MerciPaid } from "../../merci/[reference]/MerciPaid.tsx";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function ApercuMerci({ searchParams }: { searchParams: Promise<{ type?: string; offre?: string; maketia?: string; pack?: string }> }) {
  if (process.env.VERCEL_ENV === "production") notFound();
  const sp = await searchParams;
  const course = sp.type === "course";
  return (
    <MerciPaid
      reference="MK-APERCU0000000000000"
      title={course ? "Excel facile en 7 jours (formation)" : "Excel facile en 7 jours"}
      amountXof={5000}
      email="acheteur@exemple.com"
      type={course ? "course" : "file"}
      ttlHours={24}
      links={
        course
          ? []
          : [
              { id: "1", filename: "Excel-facile-7-jours.pdf", url: "#", size: 4_718_592 },
              { id: "2", filename: "Modele-tableau-de-caisse.xlsx", url: "#", size: 86_016 },
            ]
      }
      upsell={sp.offre === "1" ? { title: "Le pack de 30 modèles prêts à remplir", pitch: "Caisse, stock, dépenses, factures : à ouvrir et utiliser tout de suite.", priceXof: 3000 } : null}
      maketiaOffer={sp.maketia === "1" ? { productId: "apercu", title: "Exemple d'offre Maketia", pitch: "Exemple : le texte de la page du produit Maketia s'affiche ici.", priceXof: 2000 } : null}
      parentReference={null}
      pack={sp.pack === "1" ? [
        { id: "p1", title: "Excel pour les commerçants (formation)", type: "course", href: "#", files: [] },
        { id: "p2", title: "Modèles de factures", type: "file", href: null, files: [{ id: "f1", filename: "Modeles-factures.xlsx", url: "#", size: 120_000 }] },
      ] : undefined}
    />
  );
}
