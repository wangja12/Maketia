import { SlideCourse, SlideDashboard, SlideFollowUp, SlidePayment, SlideSalesPage } from "./Art.tsx";

// Bande de visuels qui défile sans arrêt, comme sur systeme.io : l'outil, et deux vraies pages faites avec Maketia.
const ITEMS: { key: string; kind: "art" | "page"; el: React.ReactNode }[] = [
  { key: "editeur", kind: "art", el: <SlideSalesPage /> },
  { key: "page-probleme", kind: "page", el: <img src="/landing/modeles/b.jpg" alt="Modèle de page de vente « Problème »" width={390} height={760} loading="lazy" /> },
  { key: "paiement", kind: "art", el: <SlidePayment /> },
  { key: "tableau", kind: "art", el: <SlideDashboard /> },
  { key: "page-cinema", kind: "page", el: <img src="/landing/modeles/j.jpg" alt="Modèle de page de vente « Cinéma »" width={390} height={760} loading="lazy" /> },
  { key: "formation", kind: "art", el: <SlideCourse /> },
  { key: "relances", kind: "art", el: <SlideFollowUp /> },
];

export function Showcase() {
  return (
    <div className="showcase-band" id="fonctionnalites">
      <div className="marquee">
        <div className="marquee-track">
          {[0, 1].map((copy) =>
            ITEMS.map((it) => (
              <div key={`${copy}-${it.key}`} className={`marquee-item ${it.kind}`} aria-hidden={copy === 1 ? true : undefined}>
                {it.el}
              </div>
            )),
          )}
        </div>
      </div>
    </div>
  );
}
