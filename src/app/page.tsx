import Link from "next/link";
import { FaCheck, FaEarthAfrica, FaMobileScreen, FaShieldHalved, FaWandMagicSparkles } from "react-icons/fa6";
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
  "Ton espace membre prêt en une soirée",
  "0 FCFA par mois : tu ne paies que quand tu vends",
];

// Ce qui distingue Maketia, dit franchement.
const EDGE = [
  {
    icon: <FaMobileScreen />,
    title: "Le Mobile Money, de base",
    text: "Wave, Orange Money, MTN, Moov et la carte sont prêts dès ton inscription. Pas de compte à ouvrir chez un prestataire de paiement.",
  },
  {
    icon: <FaWandMagicSparkles />,
    title: "L'IA écrit, tu choisis",
    text: "Donne le nom et le prix de ton produit : Maketia écrit ta page sous plusieurs angles, répartit tes visiteurs entre les versions et garde celle qui vend le plus.",
  },
  {
    icon: <FaEarthAfrica />,
    title: "Pensé pour l'Afrique",
    text: "Prix en FCFA, pages légères pour les connexions lentes, tout se gère depuis ton téléphone. Fait pour les créateurs d'ici, pas adapté après coup.",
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
        <p className="sub">Tes clients paient en Wave, Orange Money, MTN ou Moov. Maketia livre et relance pour toi.</p>
        <Capture label="Commencer" />
        <p className="nocard"><FaCheck aria-hidden="true" />Gratuit, sans carte bancaire</p>
        <ul className="points">
          {POINTS.map((p) => <li key={p}><FaCheck aria-hidden="true" />{p}</li>)}
        </ul>
        <PaymentLogos center />
      </section>

      <section className="example" aria-labelledby="exemple-titre">
        <div className="example-text">
          <h2 id="exemple-titre">Voici à quoi ressemble ta page</h2>
          <p>Une vraie page de vente faite avec Maketia, ici pour un produit de démonstration : « Excel facile en 7 jours ». Toi, tu mets ton produit, tes images et ton prix.</p>
          <Link className="button" href="/inscription">Créer ma page</Link>
        </div>
        <figure className="phone">
          <img src="/landing/exemple-page.jpg" width={390} height={844} loading="lazy" alt="Exemple de page de vente Maketia sur téléphone : titre, photo, prix et bouton d'achat" />
          <figcaption>Exemple avec un produit de démonstration</figcaption>
        </figure>
      </section>

      <section className="demo-head">
        <h2>Et tout le reste, au même endroit</h2>
        <p className="sub">L'éditeur, le paiement, ton tableau de bord, l'espace formation et les relances.</p>
      </section>
      <Showcase />

      <section className="why" id="pourquoi">
        <h2>Ce qui change avec Maketia</h2>
        <div className="cards">
          {EDGE.map((w) => (
            <article key={w.title} className="card2">
              <span className="avatar-icon" aria-hidden="true">{w.icon}</span>
              <h3>{w.title}</h3>
              <p>{w.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="trust">
        <span className="avatar-icon" aria-hidden="true"><FaShieldHalved /></span>
        <h2>Maketia démarre, et on te le dit franchement</h2>
        <p>Tu ne verras ici ni chiffres gonflés ni avis inventés. Même règle sur ta page : l'IA ne peut pas inventer de témoignages ni de résultats, et les avis affichés viennent uniquement de personnes qui ont payé.</p>
        <p className="muted">Rejoins les premiers créateurs et dis-nous ce qu'il te manque.</p>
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
