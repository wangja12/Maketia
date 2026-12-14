import Link from "next/link";
import { FaCheck } from "react-icons/fa6";
import { Icon } from "@/components/landing/Art.tsx";
import { SiteFooter } from "@/components/SiteFooter.tsx";
import { SiteHeader } from "@/components/landing/SiteHeader.tsx";
import { Showcase } from "@/components/landing/Showcase.tsx";
import { PaymentLogos } from "@/components/PaymentLogos.tsx";

export const metadata = { alternates: { canonical: "/" } };

// Ce que le créateur n'a plus à faire : visible dès le premier écran.
const POINTS = [
  "Ta page de vente écrite par l'IA",
  "Livraison automatique après chaque paiement",
  "Relances automatiques des paiements non terminés",
  "Ton IA (Claude, ChatGPT) gère ta boutique pour toi",
  "0 FCFA par mois : tu ne paies que quand tu vends",
];

// Ce qui distingue Maketia, dit franchement.

// Ce que Maketia fait pour chaque type de produit (bloc d'origine, remis à sa place).
const WHY = [
  {
    icon: "book",
    who: "E-books et guides",
    title: "Ton e-book se vend même quand tu dors",
    text: "Chaque paiement envoie le fichier à ton client, sans un message de ta part.",
  },
  {
    icon: "play",
    who: "Formations vidéo",
    title: "Enseigne une fois, transmets à tous",
    text: "Modules, leçons et suivi des élèves, prêts sur téléphone.",
  },
  {
    icon: "layers",
    who: "Pages de vente",
    title: "La page qui vend le plus gagne",
    text: "Plusieurs versions de ta page : Maketia garde la meilleure.",
  },
];

function Capture({ label }: { label: string }) {
  return (
    <form className="capture" action="/inscription" method="get">
      <input type="email" name="email" required inputMode="email" autoComplete="email" placeholder="Entre ton adresse e-mail" aria-label="Ton adresse e-mail" />
      <button type="submit">{label}</button>
    </form>
  );
}

export default function Home() {
  return (
    <>
      <div className="header-wrap"><SiteHeader /></div>

      <section className="hero">
        <p className="kicker-line">Pour les créateurs d'Afrique</p>
        <h1>Vends tes <span className="mark">e-books, formations</span> et fichiers</h1>
        <p className="sub">Tes clients paient par Wave, Orange Money, MTN ou Moov. Maketia livre et relance pour toi.</p>
        <Capture label="Commencer" />
        <p className="nocard"><FaCheck aria-hidden="true" />Gratuit, sans carte bancaire</p>
        <ul className="points">
          {POINTS.map((p) => <li key={p}><FaCheck aria-hidden="true" />{p.startsWith("Ton IA") ? <Link href="/ia">{p}</Link> : p}</li>)}
        </ul>
        <PaymentLogos center />
      </section>

      <Showcase />


      <section className="why types">
        <div className="type-cards">
          {WHY.map((w) => (
            <article key={w.who} className="type-card">
              <div className="type-who">
                <span className="type-icon" aria-hidden="true"><Icon name={w.icon} size={18} /></span>
                <span>{w.who}</span>
              </div>
              <h3>{w.title}</h3>
              <p>{w.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="cta-box">
        <h2>Tout ce qu'il faut pour vendre tes produits digitaux</h2>
        <p className="sub">Ta page, le paiement en Mobile Money, la livraison et les relances, réunis au même endroit</p>
        <Capture label="Créer mon compte" />
        <p className="nocard"><FaCheck aria-hidden="true" />Gratuit, sans carte bancaire</p>
      </section>

      <SiteFooter />
    </>
  );
}
