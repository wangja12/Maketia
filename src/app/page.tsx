import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter.tsx";

const FEATURES = [
  { title: "Ta page de vente écrite pour toi", text: "Réponds à cinq questions sur ton produit. L'IA écrit une page claire, pensée pour le téléphone, que tu relis et corriges avant de publier." },
  { title: "Payé en Wave, Orange Money, MTN ou carte", text: "Tes clients paient comme ils en ont l'habitude, en francs CFA. Paiement sécurisé par un prestataire de paiement spécialisé." },
  { title: "Accès livré tout seul", text: "Dès que le paiement est confirmé, ton client reçoit son fichier ou l'accès à sa formation par e-mail. Tu n'as rien à envoyer." },
  { title: "Formations vidéo protégées", text: "Espace membre sur téléphone et ordinateur, vidéos en lecture protégée, adresse de l'élève affichée sur la vidéo pour décourager le partage." },
  { title: "Plusieurs pages testées à ta place", text: "Publie jusqu'à trois versions de ta page. Maketia mesure laquelle vend le mieux et te propose de garder la gagnante." },
  { title: "Relances et alertes", text: "Un client n'est pas allé au bout du paiement ? Il reçoit une relance. Toi, tu es prévenu à chaque vente par e-mail ou Telegram." },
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
  { q: "Combien ça coûte ?", a: "Rien par mois. Maketia prend 7 % sur chaque vente, en plus des frais du moyen de paiement (1,95 % hors taxes en Mobile Money)." },
  { q: "Quand est-ce que je reçois mon argent ?", a: "Ta part est versée sur ton numéro Mobile Money par le prestataire de paiement, sans que tu aies à la réclamer." },
  { q: "Quels produits puis-je vendre ?", a: "Des fichiers (e-books, guides, modèles, presets, code) et des formations vidéo. Pas de produit physique." },
  { q: "L'IA peut-elle inventer des témoignages ?", a: "Non. Maketia bloque les témoignages, les chiffres de résultats et les promesses de gains inventés. Tu restes maître de ce que tu publies." },
];

export default function Home() {
  return (
    <>
      <nav className="top">
        <Link className="brand" href="/">Maketia</Link>
        <a href="#fonctionnalites">Fonctionnalités</a>
        <a href="#tarifs">Tarifs</a>
        <a href="#faq">Questions</a>
        <span style={{ marginLeft: "auto" }} className="row">
          <Link href="/connexion">Connexion</Link>
          <Link className="button" href="/connexion">Commencer</Link>
        </span>
      </nav>

      <header className="hero">
        <div className="container narrow">
          <p className="kicker">Pour les créateurs d'Afrique francophone</p>
          <h1>Dépose ton produit. Maketia le vend en Mobile Money.</h1>
          <p className="lead">
            Ta page de vente écrite par l'IA, le paiement en Wave, Orange Money, MTN ou carte, et l'accès livré tout seul à tes clients.
            Sans technique, sans abonnement.
          </p>
          <div className="row">
            <Link className="button big" href="/connexion">Créer mon espace gratuitement</Link>
            <a className="button secondary big" href="#comment">Voir comment ça marche</a>
          </div>
          <p className="small muted">0 FCFA par mois · 7 % par vente · Aucune carte bancaire demandée</p>
        </div>
      </header>

      <main>
        <section id="fonctionnalites" className="container">
          <h2 className="center">Tout ce qu'il faut pour vendre, au même endroit</h2>
          <div className="features">
            {FEATURES.map((f) => (
              <div key={f.title} className="card">
                <h3>{f.title}</h3>
                <p className="muted">{f.text}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="comment" className="container narrow">
          <h2 className="center">En ligne en quinze minutes</h2>
          <ol className="steps">
            {STEPS.map((s) => <li key={s}>{s}</li>)}
          </ol>
        </section>

        <section id="tarifs" className="container">
          <h2 className="center">Un tarif simple</h2>
          <div className="pricing">
            <div className="card">
              <h3>Démarrage</h3>
              <p className="price-big">0 FCFA <span className="small muted">/ mois</span></p>
              <p><b>7 % par vente</b>, plus les frais de paiement.</p>
              <ul>
                <li>Produits et formations illimités</li>
                <li>Pages de vente écrites par l'IA</li>
                <li>Tests de pages et relances</li>
                <li>Alertes e-mail et Telegram</li>
              </ul>
              <Link className="button" href="/connexion">Commencer</Link>
            </div>
            <div className="card muted-card">
              <h3>Pro <span className="badge">bientôt</span></h3>
              <p className="price-big">32 000 FCFA <span className="small muted">/ mois</span></p>
              <p><b>2 % par vente</b>, pour ceux qui vendent beaucoup.</p>
              <ul>
                <li>Tout le plan Démarrage</li>
                <li>Ton propre nom de domaine</li>
                <li>Plus de vidéo incluse</li>
                <li>Connexion à tes outils</li>
              </ul>
            </div>
          </div>
        </section>

        <section id="faq" className="container narrow">
          <h2 className="center">Questions fréquentes</h2>
          {FAQ.map((f) => (
            <details key={f.q} className="faq">
              <summary>{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
        </section>

        <section className="container narrow center" style={{ paddingBottom: 48 }}>
          <h2>Ton prochain produit mérite d'être vendu.</h2>
          <Link className="button big" href="/connexion">Créer mon espace</Link>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
