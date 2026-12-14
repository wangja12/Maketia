// Aperçu interne d'un produit fait sur commande, pour le voir sur téléphone. 404 en production.
// ?etat=attente : la page d'attente après paiement ; ?etat=prete : la commande livrée ; sinon : le formulaire de paiement.
import { demoPagesAllowed } from "@/lib/demo/allowed.ts";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DemoVisit } from "@/components/MadeToOrder.tsx";
import { PaymentLogos } from "@/components/PaymentLogos.tsx";
import { MerciPaid } from "../../merci/[reference]/MerciPaid.tsx";
import { CreationStatus } from "../../merci/[reference]/CreationStatus.tsx";
import { ApercuFichier } from "./ApercuFichier.tsx";

export const metadata: Metadata = { robots: { index: false, follow: false } };

const VARS = {
  "--pg-bg": "#ffffff",
  "--pg-text": "#1d1430",
  "--pg-muted": "#6b6577",
  "--pg-border": "#e5e5e2",
  "--pg-accent": "#1d1430",
  "--pg-accent-text": "#ffffff",
  "--pg-ink": "#1d1430",
} as React.CSSProperties;

export default async function ApercuCommande({ searchParams }: { searchParams: Promise<{ etat?: string; prenom?: string; questions?: string }> }) {
  if (!demoPagesAllowed()) notFound();
  const sp = await searchParams;
  if (sp.etat === "attente" || sp.etat === "prete") {
    const ready = sp.etat === "prete";
    return (
      <MerciPaid
        reference="MK-APERCU0000000000000"
        title="Visite vidéo de ta maison"
        amountXof={6500}
        email="acheteur@exemple.com"
        type="file"
        ttlHours={72}
        links={[]}
        upsell={null}
        parentReference={null}
        creation={
          <CreationStatus
            reference="MK-APERCU0000000000000"
            email="acheteur@exemple.com"
            kind="visit_video"
            status={ready ? "done" : "running"}
            step="images"
            manualLink={null}
            files={ready ? [
              { id: "v", filename: "visite-complete.mp4", mime: "video/mp4", size: 6_800_000, url: "/demos/visite/visite-2.mp4" },
              { id: "1", filename: "01-facade.png", mime: "image/png", size: 1_900_000, url: "/demos/visite/visite-1.jpg" },
              { id: "2", filename: "02-sejour.png", mime: "image/png", size: 1_700_000, url: "#" },
              { id: "3", filename: "03-chambre.png", mime: "image/png", size: 1_600_000, url: "#" },
            ] : []}
          />
        }
      />
    );
  }
  const livre = sp.prenom === "1";
  // ?questions=1 : places limitées, nombre de ventes et deux questions du créateur.
  const questions = sp.questions === "1";
  return (
    <main className="container narrow" style={{ paddingTop: 24, paddingBottom: 48, ...VARS }}>
      <h1 style={{ fontSize: 24 }}>{questions ? "Atelier Excel en direct" : livre ? "Le livre où ton enfant est le héros" : "Visite vidéo de ta maison"}</h1>
      <div className="pg-price-box" style={{ border: "1px solid var(--border)", borderRadius: 8, padding: 16 }}>
        <p style={{ fontSize: 22, fontWeight: 700, margin: "0 0 12px" }}>{livre ? "3 000 FCFA" : "6 500 FCFA"}</p>
        <form>
          {questions && <p className="pg-scarcity">Plus que 7 places. <span>Déjà 50+ acheteurs.</span></p>}
          {!livre && !questions && <DemoVisit />}
          {questions && (
            <>
              <label htmlFor="q1">Ton numéro WhatsApp</label>
              <input id="q1" type="tel" inputMode="tel" />
              <label htmlFor="q2">Ta ville (facultatif)</label>
              <input id="q2" />
            </>
          )}
          {livre && (
            <>
              <label htmlFor="personal-name">Prénom de l'enfant</label>
              <input id="personal-name" maxLength={40} placeholder="Il sera écrit dans le livre" />
            </>
          )}
          {!livre && !questions && <ApercuFichier />}
          <label htmlFor="name">Ton nom</label>
          <input id="name" />
          <label htmlFor="email">Ton e-mail (ton accès y sera envoyé)</label>
          <input id="email" type="email" />
          <button className="pg-btn pg-btn-lg" type="button" style={{ width: "100%", marginTop: 12 }}>Je commande</button>
          <PaymentLogos />
        </form>
      </div>
    </main>
  );
}
