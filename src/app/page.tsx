import Link from "next/link";
import { FaCheck, FaEarthAfrica, FaMobileScreen, FaWandMagicSparkles } from "react-icons/fa6";
import { Icon } from "@/components/landing/Art.tsx";
import { SiteFooter } from "@/components/SiteFooter.tsx";
import { SiteHeader } from "@/components/landing/SiteHeader.tsx";
import { Showcase } from "@/components/landing/Showcase.tsx";
import { PaymentLogos } from "@/components/PaymentLogos.tsx";
import { RECIPE_COUNT } from "@/lib/core/design.ts";

export const metadata = { alternates: { canonical: "/" } };

// Ce que le créateur n'a plus à faire : visible dès le premier écran.
const POINTS = [
  "Ta page de vente écrite par l'IA",
  "Livraison automatique après chaque paiement",
  "Relances automatiques des paiements non terminés",
  "Ton espace membre prêt en une soirée",
  "0 FCFA par mois : tu ne paies que quand tu vends",
];

// Quelques modèles de la galerie (captures de vraies pages, produit de démonstration).
const MODELES = [
  { key: "a", name: "Référence", text: "Texte et image, l'essentiel dans l'ordre" },
  { key: "b", name: "Problème", text: "Ouvre sur le souci de ton client" },
  { key: "c", name: "Transformation", text: "Montre l'avant et l'après" },
  { key: "g", name: "Éditorial", text: "Sobre, comme un article de magazine" },
  { key: "i", name: "Mosaïque", text: "Des blocs faciles à lire sur téléphone" },
  { key: "j", name: "Cinéma", text: "Une grande photo qui accroche" },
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

// Ce que Maketia fait pour chaque type de produit (bloc d'origine, remis à sa place).
const WHY = [
  {
    icon: "book",
    who: "E-books et guides",
    role: "PDF, modèles, fichiers ZIP",
    title: "Ton fichier livré à chaque vente",
    text: "Dépose ton fichier une fois. À chaque paiement confirmé, ton client reçoit son lien de téléchargement par e-mail, sans que tu aies à répondre à un seul message.",
  },
  {
    icon: "play",
    who: "Formations vidéo",
    role: "Modules, leçons, suivi",
    title: "Ton espace membre prêt en une soirée",
    text: "Range tes vidéos en modules. Tes élèves suivent leur progression sur téléphone, et leur adresse s'affiche sur la vidéo pour décourager le partage.",
  },
  {
    icon: "layers",
    who: "Pages de vente",
    role: "Jusqu'à 6 versions par produit",
    title: "Plusieurs versions de ta page, la meilleure gagne",
    text: "Maketia écrit ta page sous plusieurs angles : le problème, le résultat, la démonstration. Tes visiteurs sont répartis entre les versions, et tu vois laquelle vend le plus.",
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

      <Showcase />

      <section className="modeles" aria-labelledby="modeles-titre">
        <h2 id="modeles-titre">Des modèles prêts à l'emploi</h2>
        <p className="sub">Choisis une mise en page, l'IA écrit le texte, tu ajoutes tes images et ton prix. {RECIPE_COUNT} mises en page au choix.</p>
        <div className="modeles-grid">
          {MODELES.map((m) => (
            <figure key={m.key} className="modele">
              <div className="shot"><img src={`/landing/modeles/${m.key}.jpg`} alt={`Modèle de page de vente « ${m.name} »`} width={390} height={760} loading="lazy" /></div>
              <figcaption><b>{m.name}</b><span>{m.text}</span></figcaption>
            </figure>
          ))}
        </div>
        <Link className="button" href="/inscription">Choisir mon modèle</Link>
      </section>

      <section className="why edge" id="pourquoi">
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

      <section className="why types">
        <div className="cards">
          {WHY.map((w) => (
            <article key={w.who} className="card2">
              <div className="who">
                <span className="avatar-icon"><Icon name={w.icon} size={26} /></span>
                <div><b>{w.who}</b><span>{w.role}</span></div>
              </div>
              <div className="dots" aria-hidden="true"><i /><i /><i /></div>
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
