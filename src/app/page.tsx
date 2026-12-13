import { SiteFooter } from "@/components/SiteFooter.tsx";
import { SiteHeader } from "@/components/landing/SiteHeader.tsx";
import { Showcase } from "@/components/landing/Showcase.tsx";
import { Typed } from "@/components/landing/Typed.tsx";
import { Icon } from "@/components/landing/Art.tsx";
import { MobileCta } from "@/components/MobileCta.tsx";

export const metadata = { alternates: { canonical: "/" } };

const WORDS = ["vendre tes e-books", "vendre tes formations", "encaisser en Mobile Money", "livrer tes clients"];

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
    <form className="capture" action="/connexion" method="get">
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
        <h1>Ta plateforme pour<br /><Typed words={WORDS} /></h1>
        <p className="sub">Pensée pour les créateurs d'Afrique francophone<br />Crée ton espace gratuitement</p>
        <Capture label="C'est parti" />
        <div className="chips">
          <span className="chip"><Icon name="thumb" />0 FCFA par mois</span>
          <span className="chip"><Icon name="check" />Pas de carte bancaire</span>
        </div>
      </section>

      <Showcase />

      <section className="why" id="pourquoi">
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
        <Capture label="Créer mon espace GRATUIT" />
        <div className="checkline"><Icon name="check" />Pas de carte bancaire</div>
      </section>

      <SiteFooter />
      <MobileCta />
    </>
  );
}
