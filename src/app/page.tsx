import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter.tsx";
import { HeroCarousel } from "@/components/landing/HeroCarousel.tsx";
import { Icon, ShotCourse, ShotDashboard, ShotFollowUp, ShotPayment, ShotSales } from "@/components/landing/Art.tsx";

const FEATURES = [
  { icon: "ia", color: "#0a7cff", bg: "v1", tag: "IA", title: "Ta page de vente écrite pour toi", text: "Réponds à cinq questions sur ton produit. L'IA écrit une page claire, pensée pour le téléphone, que tu relis et corriges avant de publier." },
  { icon: "pay", color: "#12a150", bg: "v2", tag: "Paiement", title: "Payé en Wave, Orange Money, MTN ou carte", text: "Tes clients paient comme ils en ont l'habitude, en francs CFA. Paiement sécurisé par un prestataire de paiement spécialisé." },
  { icon: "send", color: "#6d5cf6", bg: "v3", tag: "Livraison", title: "Accès livré tout seul", text: "Dès que le paiement est confirmé, ton client reçoit son fichier ou l'accès à sa formation par e-mail. Tu n'as rien à envoyer." },
  { icon: "video", color: "#0284c7", bg: "v4", tag: "Formation", title: "Formations vidéo protégées", text: "Espace membre sur téléphone et ordinateur, vidéos en lecture protégée, adresse de l'élève affichée sur la vidéo pour décourager le partage." },
  { icon: "ab", color: "#c27803", bg: "v5", tag: "Tests", title: "Plusieurs pages testées à ta place", text: "Publie jusqu'à trois versions de ta page. Maketia mesure laquelle vend le mieux et te propose de garder la gagnante." },
  { icon: "bell", color: "#db2777", bg: "v6", tag: "Relances", title: "Relances et alertes", text: "Un client n'est pas allé au bout du paiement ? Il reçoit une relance. Toi, tu es prévenu à chaque vente par e-mail ou Telegram." },
];

const STEPS = [
  "Crée ton compte avec ton e-mail, sans mot de passe.",
  "Donne ton numéro Mobile Money pour recevoir tes gains.",
  "Dépose ton produit : un PDF, un ZIP, des modèles ou tes vidéos.",
  "Laisse l'IA écrire ta page, relis-la et publie.",
  "Partage ton lien dans tes pubs, ta bio et tes statuts WhatsApp.",
];

const FAQ = [
  { q: "Faut-il savoir coder ou ouvrir un compte chez un prestataire de paiement ?", a: "Non. Tu donnes ton numéro Mobile Money, Maketia s'occupe du reste." },
  { q: "Combien ça coûte ?", a: "Rien par mois. Maketia prend 7 % sur chaque vente, en plus des frais du moyen de paiement (environ 1 % + 100 FCFA par paiement)." },
  { q: "Quand est-ce que je reçois mon argent ?", a: "Ta part t'est versée sur ton numéro Mobile Money, sans que tu aies à la réclamer." },
  { q: "Quels produits puis-je vendre ?", a: "Des fichiers (e-books, guides, modèles, presets, code) et des formations vidéo. Pas de produit physique." },
  { q: "L'IA peut-elle inventer des témoignages ?", a: "Non. Maketia bloque les témoignages, les chiffres de résultats et les promesses de gains inventés. Tu restes maître de ce que tu publies." },
];

const SHOTS = [
  { el: <ShotSales />, title: "Page de vente", text: "Écrite par l'IA, relue par toi." },
  { el: <ShotPayment />, title: "Paiement Mobile Money", text: "Wave, Orange Money, MTN ou carte." },
  { el: <ShotDashboard />, title: "Tableau de bord", text: "Tes ventes et tes gains du jour." },
  { el: <ShotCourse />, title: "Espace formation", text: "Vidéos protégées, progression suivie." },
  { el: <ShotFollowUp />, title: "Relances", text: "Les paiements abandonnés relancés." },
];

export default function Home() {
  return (
    <>
      <HeroCarousel />

      <main>
        <section className="lp-section" style={{ paddingBottom: 24 }}>
          <h2>Tout ce qu'il faut pour vendre, au même endroit</h2>
          <p className="intro">Un seul outil pour ta page, le paiement, la livraison et le suivi. Pas besoin d'en brancher cinq.</p>
          <div className="showcase">
            {SHOTS.map((s) => (
              <div key={s.title} className="shot">{s.el}<b>{s.title}</b><span>{s.text}</span></div>
            ))}
          </div>
        </section>

        <section id="fonctionnalites" className="lp-section">
          <div className="container" style={{ paddingTop: 0, paddingBottom: 0 }}>
            <h2>Fonctionnalités</h2>
            <p className="intro">Pensé pour les créateurs d'Afrique francophone qui vendent depuis leur téléphone.</p>
            <div className="tiles">
              {FEATURES.map((f) => (
                <article key={f.title} className="tile">
                  <div className={`visual ${f.bg}`}><Icon name={f.icon} color={f.color} /></div>
                  <h3>{f.title}</h3>
                  <p>{f.text}</p>
                  <div className="meta"><span>{f.tag}</span><span>Inclus</span></div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="comment" className="lp-section" style={{ background: "#fff" }}>
          <div className="container" style={{ paddingTop: 0, paddingBottom: 0 }}>
            <h2>En ligne en quinze minutes</h2>
            <p className="intro">Cinq étapes, sans technique.</p>
            <div className="step-grid">
              {STEPS.map((s, n) => (
                <div key={s} className="step"><div className="num">{n + 1}</div><p style={{ margin: 0 }}>{s}</p></div>
              ))}
            </div>
          </div>
        </section>

        <section id="tarifs" className="lp-section">
          <div className="container" style={{ paddingTop: 0, paddingBottom: 0 }}>
            <h2>Un tarif simple</h2>
            <p className="intro">Tu ne paies rien tant que tu ne vends pas.</p>
            <div className="pricing">
              <div className="price-card featured">
                <h3>Démarrage</h3>
                <p className="price-big">0 FCFA <span className="small muted">/ mois</span></p>
                <p><b>7 % par vente</b>, plus les frais de paiement.</p>
                <ul>
                  <li>Produits et formations illimités</li>
                  <li>Pages de vente écrites par l'IA</li>
                  <li>Tests de pages et relances</li>
                  <li>Alertes e-mail et Telegram</li>
                </ul>
                <Link className="button btn-white" href="/connexion">Commencer gratuitement</Link>
              </div>
              <div className="price-card">
                <h3>Pro <span className="badge">bientôt</span></h3>
                <p className="price-big">32 000 FCFA <span className="small muted">/ mois</span></p>
                <p><b>2 % par vente</b>, pour ceux qui vendent beaucoup.</p>
                <ul>
                  <li>Tout le plan Démarrage</li>
                  <li>Ton propre nom de domaine</li>
                  <li>Plus de vidéo incluse</li>
                  <li>Connexion à tes outils</li>
                </ul>
                <span className="button secondary" aria-disabled="true">Bientôt disponible</span>
              </div>
            </div>
          </div>
        </section>

        <section id="faq" className="lp-section" style={{ paddingTop: 24 }}>
          <div className="container" style={{ paddingTop: 0, paddingBottom: 0 }}>
            <h2>Questions fréquentes</h2>
            <div className="faq-list" style={{ marginTop: 32 }}>
              {FAQ.map((f) => (
                <details key={f.q} className="faq">
                  <summary>{f.q}</summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="cta-band pale-bg">
          <h2>Ton prochain produit mérite d'être vendu</h2>
          <form className="capture center-x" action="/connexion" method="get">
            <input type="email" name="email" required placeholder="Ton adresse e-mail" aria-label="Ton adresse e-mail" />
            <button type="submit">Créer mon espace</button>
          </form>
          <div className="chips center-x">
            <span className="chip light">0 FCFA par mois</span>
            <span className="chip light">Pas de carte bancaire</span>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
