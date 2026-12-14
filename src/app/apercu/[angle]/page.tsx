// Aperçu interne d'un modèle de page de vente, pour tester le rendu sur téléphone et sur ordinateur.
// N'existe que sur les déploiements de prévisualisation et en local : en production, la page renvoie 404.

import { demoPagesAllowed } from "@/lib/demo/allowed.ts";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageRenderer } from "@/components/page/PageRenderer.tsx";
import { ExitOffer } from "@/components/ExitOffer.tsx";
import { PromoBanner } from "@/components/PromoBanner.tsx";
import { LENGTHS, designFromTemplate, pickTemplate, templateById, type PageLength } from "@/lib/core/design.ts";
import { ANGLE_LIST, type Angle } from "@/lib/core/salespage.ts";
import { EXEMPLES, EXEMPLE_PRODUIT, photoExemple } from "@/lib/demo/exemples.ts";
import { CODE_DIAGNOSTIC, CODE_EXEMPLE } from "@/lib/demo/code-exemple.ts";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function Apercu({
  params,
  searchParams,
}: {
  params: Promise<{ angle: string }>;
  searchParams: Promise<{ modele?: string; w?: string; photo?: string; code?: string; capture?: string; blocs?: string; longueur?: string; prix?: string; depart?: string; promo?: string }>;
}) {
  if (!demoPagesAllowed()) notFound();
  const { angle } = await params;
  const sp = await searchParams;
  if (!(ANGLE_LIST as string[]).includes(angle)) notFound();
  const ex = EXEMPLES.find((e) => e.angle === angle);
  if (!ex) return notFound();
  const t = (sp.modele && templateById(sp.modele)) || pickTemplate(angle as Angle, 0);
  // ?photo=1 : images d'exemple (photos libres) à la place de celles que le créateur mettra.
  const ph = sp.photo === "1";
  const design = {
    ...designFromTemplate(t),
    heroImage: ph ? photoExemple(angle as Angle) : null,
    aboutImage: ph ? photoExemple(angle === "gain" ? "demo" : "gain") : null,
    faqImage: ph ? photoExemple(angle === "local" ? "proof" : "local") : null,
    creatorImage: ph ? photoExemple(angle === "pain" ? "demo" : "pain") : null,
    ...((LENGTHS as readonly string[]).includes(sp.longueur ?? "") ? { length: sp.longueur as PageLength } : {}),
  };
  // ?blocs=1 : remplit les blocs ajoutés (pour qui, créateur, extrait, avis) avec des textes de démonstration
  // clairement marqués, pour voir leur mise en page. Jamais en production (voir plus haut).
  const blocs = sp.blocs === "1";
  const prix = Number(sp.prix);
  // ?promo=1 : prix promo (prix normal barré) et bannière avec compte à rebours de 2 jours.
  const promo = sp.promo === "1";
  const basePrice = prix >= 100 ? Math.round(prix) : EXEMPLE_PRODUIT.priceXof;
  const product = {
    ...EXEMPLE_PRODUIT,
    ...(prix >= 100 ? { priceXof: Math.round(prix) } : {}),
    ...(promo ? { priceXof: Math.round((basePrice * 0.7) / 100) * 100, compareAtXof: basePrice } : {}),
    ...(blocs
      ? {
          sampleUrl: "#",
          sampleLabel: "PDF · exemple",
          reviews: [1, 2, 3].map((k) => ({
            name: "Prénom N.",
            rating: 5,
            body: "Exemple : ici s'affiche l'avis d'une personne qui a payé ce produit, avec sa note.",
            date: new Date(Date.UTC(2026, 11, 10 + k)).toISOString(),
          })),
        }
      : {}),
  };
  const content = blocs
    ? {
        ...ex.content,
        forWho: ["Tu débutes complètement avec Excel", "Tu as un téléphone ou un ordinateur", "Tu peux donner 30 minutes par jour pendant une semaine"],
        notForWho: ["Tu maîtrises déjà les tableaux croisés dynamiques", "Tu cherches une formation de comptabilité complète"],
        creatorName: "Prénom Nom",
        creatorBio: "Exemple : ici, le créateur se présente avec ses propres mots. Son parcours, ce qu'il fait au quotidien, et pourquoi il a créé ce produit.",
      }
    : ex.content;
  const n = Number(sp.w);
  const w = n > 0 ? Math.min(1600, Math.max(320, n)) : null;
    // ?code=1 : page en code sur mesure (comme l'écrirait une IA branchée par MCP) ; ?code=diag : contrôle de l'isolation.
  const codeHtml = sp.code === "1" ? CODE_EXEMPLE : sp.code === "diag" ? CODE_DIAGNOSTIC : null;
  // ?capture=1 : pour les captures pleine page (images chargées d'emblée, barre d'achat du bas masquée).
  const cap = sp.capture === "1";
  const rendered = <PageRenderer content={content} design={design} product={product} codeHtml={codeHtml} eagerImages={cap} />;
  const page = promo ? (
    <>
      <PromoBanner banner={{ text: "Exemple : -30 % jusqu'à dimanche seulement", endsAt: new Date(Date.now() + 2 * 86_400_000 + 5 * 3_600_000).toISOString() }} />
      {rendered}
    </>
  ) : rendered;
  const cls = cap ? "apercu-capture" : undefined;
  // ?depart=1 : la fenêtre de l'offre de départ, ouverte d'emblée.
  if (sp.depart === "1") {
    return (
      <div id="apercu" className={cls} style={w ? { width: w, margin: "0 auto" } : undefined}>
        {page}
        <ExitOffer productId="apercu" openNow fromPriceXof={product.priceXof} offer={{ title: "Exemple d'offre de départ", pitch: "Exemple : le sous-titre de la page du produit proposé.", priceXof: 1500, href: "#" }} />
      </div>
    );
  }
  return w ? (
    <div id="apercu" className={cls} style={{ width: w, margin: "0 auto" }}>{page}</div>
  ) : (
    <div id="apercu" className={cls}>{page}</div>
  );
}
