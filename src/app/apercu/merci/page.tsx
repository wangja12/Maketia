// Aperçu interne de la page de remerciement après paiement (données d'exemple). 404 en production.
// ?type=course pour une formation ; ?offre=1 pour afficher l'offre après achat ; ?maketia=1 pour l'offre Maketia (après celle du créateur).
import { demoPagesAllowed } from "@/lib/demo/allowed.ts";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MerciPaid } from "../../merci/[reference]/MerciPaid.tsx";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function ApercuMerci({ searchParams }: { searchParams: Promise<{ type?: string; offre?: string; maketia?: string; pack?: string; logiciel?: string; message?: string }> }) {
  if (!demoPagesAllowed()) notFound();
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
          : sp.logiciel === "1"
            ? [
                { id: "00000000-0000-4000-8000-000000000001", filename: "Caisse-Pro.apk", url: "#", size: 18_874_368, ready: true, sha256: "3f9a1c0e8b7d4a2f6e5c1b9d0a8f7e6d5c4b3a2918f7e6d5c4b3a29180f7e6d5" },
                { id: "00000000-0000-4000-8000-000000000002", filename: "Caisse-Pro-Windows.exe", url: "#", size: 52_428_800, ready: false },
                { id: "00000000-0000-4000-8000-000000000003", filename: "Modeles-caisse.zip", url: "#", size: 2_097_152, ready: true },
              ]
            : [
                { id: "1", filename: "Excel-facile-7-jours.pdf", url: "#", size: 4_718_592, ready: true },
                { id: "2", filename: "Modele-tableau-de-caisse.xlsx", url: "#", size: 86_016, ready: true },
              ]
      }
      upsell={sp.offre === "1" ? { title: "Le pack de 30 modèles prêts à remplir", pitch: "Caisse, stock, dépenses, factures : à ouvrir et utiliser tout de suite.", priceXof: 3000 } : null}
      maketiaOffer={sp.maketia === "1" ? { productId: "apercu", title: "Exemple d'offre Maketia", pitch: "Exemple : le texte de la page du produit Maketia s'affiche ici.", priceXof: 2000 } : null}
      parentReference={null}
      instructions={sp.message === "1" ? "Merci Awa ! Commence par la page 3 : le tableau de caisse se remplit en 10 minutes.\n\nUne question ? Écris-moi sur WhatsApp, je réponds le soir. Exemple de lien : https://exemple.com" : null}
      pack={sp.pack === "1" ? [
        { id: "p1", title: "Excel pour les commerçants (formation)", type: "course", href: "#", files: [] },
        { id: "p2", title: "Modèles de factures", type: "file", href: null, files: [{ id: "f1", filename: "Modeles-factures.xlsx", url: "#", size: 120_000, ready: true }] },
      ] : undefined}
    />
  );
}
