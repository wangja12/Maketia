// Aperçu interne d'un modèle de page de vente, pour tester le rendu sur téléphone et sur ordinateur.
// N'existe que sur les déploiements de prévisualisation et en local : en production, la page renvoie 404.

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageRenderer } from "@/components/page/PageRenderer.tsx";
import { designFromTemplate, pickTemplate, templateById } from "@/lib/core/design.ts";
import { ANGLE_LIST, type Angle } from "@/lib/core/salespage.ts";
import { EXEMPLES, EXEMPLE_PRODUIT, photoExemple } from "@/lib/demo/exemples.ts";
import { CODE_DIAGNOSTIC, CODE_EXEMPLE } from "@/lib/demo/code-exemple.ts";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function Apercu({
  params,
  searchParams,
}: {
  params: Promise<{ angle: string }>;
  searchParams: Promise<{ modele?: string; w?: string; photo?: string; code?: string; capture?: string }>;
}) {
  if (process.env.VERCEL_ENV === "production") notFound();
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
  };
  const n = Number(sp.w);
  const w = n > 0 ? Math.min(1600, Math.max(320, n)) : null;
    // ?code=1 : page en code sur mesure (comme l'écrirait une IA branchée par MCP) ; ?code=diag : contrôle de l'isolation.
  const codeHtml = sp.code === "1" ? CODE_EXEMPLE : sp.code === "diag" ? CODE_DIAGNOSTIC : null;
  // ?capture=1 : pour les captures pleine page (images chargées d'emblée, barre d'achat du bas masquée).
  const cap = sp.capture === "1";
  const page = <PageRenderer content={ex.content} design={design} product={EXEMPLE_PRODUIT} codeHtml={codeHtml} eagerImages={cap} />;
  const cls = cap ? "apercu-capture" : undefined;
  return w ? (
    <div id="apercu" className={cls} style={{ width: w, margin: "0 auto" }}>{page}</div>
  ) : (
    <div id="apercu" className={cls}>{page}</div>
  );
}
