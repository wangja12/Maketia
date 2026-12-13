import Link from "next/link";
import type { Metadata } from "next";
import { MobileCta } from "@/components/MobileCta.tsx";
import { SiteFooter } from "@/components/SiteFooter.tsx";
import { SiteHeader } from "@/components/landing/SiteHeader.tsx";
import { PaymentLogos } from "@/components/PaymentLogos.tsx";

export const metadata: Metadata = {
  title: "Tarifs",
  description: "Démarre gratuitement : 0 FCFA par mois et 7 % par vente. Paiement Mobile Money et carte, livraison automatique incluse.",
  alternates: { canonical: "/tarifs" },
};

const FAQ = [
  { q: "Faut-il savoir coder ou ouvrir un compte chez un prestataire de paiement ?", a: "Non. Tu donnes ton numéro Mobile Money, Maketia s'occupe du reste." },
  { q: "Combien ça coûte ?", a: "Rien par mois. Maketia prend 7 % sur chaque vente, en plus des frais du moyen de paiement (environ 1 % + 100 FCFA par paiement)." },
  { q: "Quand est-ce que je reçois mon argent ?", a: "Ta part t'est versée sur ton numéro Mobile Money, sans que tu aies à la réclamer." },
  { q: "Quels produits puis-je vendre ?", a: "Des fichiers (e-books, guides, modèles, presets, code) et des formations vidéo. Pas de produit physique." },
  { q: "L'IA peut-elle inventer des témoignages ?", a: "Non. Maketia bloque les témoignages, les chiffres de résultats et les promesses de gains inventés. Tu restes maître de ce que tu publies." },
];

type Cell = string | boolean;
const COMPARE: { cat: string; rows: [string, Cell, Cell][] }[] = [
  { cat: "Vente", rows: [
    ["Produits et formations", "Illimités", "Illimités"],
    ["Pages de vente écrites par l'IA", true, true],
    ["Pages de vente par produit (angles différents)", "6", "6"],
    ["Ton propre nom de domaine", false, true],
  ] },
  { cat: "Paiement", rows: [
    ["Wave, Orange Money, MTN, Moov et carte", true, true],
    ["Commission Maketia par vente", "7 %", "2 %"],
    ["Versement sur ton numéro Mobile Money", true, true],
  ] },
  { cat: "Après la vente", rows: [
    ["Livraison automatique par e-mail", true, true],
    ["Relance des paiements non terminés", true, true],
    ["Alertes e-mail et Telegram", true, true],
    ["Connexion à tes outils", false, true],
  ] },
];

function show(c: Cell) {
  if (c === true) return <span style={{ color: "var(--accent)", fontWeight: 700 }} aria-label="Inclus">✓</span>;
  if (c === false) return <span className="muted" aria-label="Non inclus">–</span>;
  return c;
}

export default function TarifsPage() {
  return (
    <>
      <SiteHeader />
      <main className="pricing-page">
        <h1>Choisis ton plan</h1>
        <div className="plans">
          <div className="plan">
            <h2>Démarrage</h2>
            <p className="desc">Tout ce qu'il faut pour vendre tes premiers produits : pages écrites par l'IA, paiement Mobile Money, livraison et relances. Tu ne paies que lorsque tu vends.</p>
            <p className="price">0 <small>FCFA / mois</small></p>
            <p className="note">7 % par vente, plus les frais de paiement. Aucune carte bancaire demandée</p>
            <Link className="button" href="/connexion">Commencer gratuitement</Link>
          </div>
          <div className="plan">
            <h2>Pro <span className="badge">bientôt</span></h2>
            <p className="desc">Pour ceux qui vendent beaucoup : une commission plus basse, ton propre nom de domaine, plus de vidéo incluse et la connexion à tes outils.</p>
            <p className="price">32 000 <small>FCFA / mois</small></p>
            <p className="note">2 % par vente, plus les frais de paiement</p>
            <span className="button off" aria-disabled="true">Bientôt disponible</span>
          </div>
        </div>

        <p className="center muted" style={{ marginTop: 40 }}>Tes clients paient avec</p>
        <PaymentLogos center />

        <section className="compare">
          <h2>Comparer les plans et fonctionnalités</h2>
          <div className="table-scroll">
          <table>
            <thead><tr><th></th><th>Démarrage</th><th>Pro</th></tr></thead>
            <tbody>
              {COMPARE.flatMap((g) => [
                <tr key={g.cat} className="cat"><td colSpan={3}>{g.cat}</td></tr>,
                ...g.rows.map(([label, a, b]) => (
                  <tr key={label}><td>{label}</td><td>{show(a)}</td><td>{show(b)}</td></tr>
                )),
              ])}
            </tbody>
          </table>
          </div>
        </section>

        <section className="faq-page" id="questions">
          <h2>Questions fréquentes</h2>
          {FAQ.map((f) => (
            <details key={f.q} className="faq">
              <summary>{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
        </section>
      </main>
      <SiteFooter />
      <MobileCta />
    </>
  );
}
