import type { Metadata } from "next";
import { SiteFooter } from "@/components/SiteFooter.tsx";
import { SiteHeader } from "@/components/landing/SiteHeader.tsx";

export const metadata: Metadata = {
  title: "Astuces",
  description: "Des astuces courtes pour créer, vendre et faire connaître tes produits digitaux, payés en Mobile Money.",
  alternates: { canonical: "/astuces" },
};

const GROUPS: { title: string; tips: [string, string][] }[] = [
  { title: "Créer", tips: [
    ["Commence petit", "Un guide court qui résout un seul problème se vend mieux qu'un long produit jamais terminé. Tu l'enrichiras après tes premiers avis."],
    ["Pars des questions qu'on te pose", "Les questions que tu reçois en message privé sont tes meilleures idées de produits : des gens attendent déjà la réponse."],
    ["Pense téléphone", "Tes clients liront sur leur téléphone. Des pages aérées, de gros titres et des vidéos courtes rendent ton produit agréable."],
  ] },
  { title: "Vendre", tips: [
    ["Un titre qui promet un résultat", "« Fais ton budget du mois en 15 minutes » donne plus envie que « Guide Excel ». Dis ce que ton client obtient."],
    ["Un prix rond en FCFA", "Un prix simple se paie sans hésiter par Wave ou Orange Money. Tu pourras le monter quand tu auras des avis."],
    ["Laisse l'IA tester pour toi", "Garde deux ou trois versions de ta page en test. Maketia te montre celle qui vend le plus, et tu gardes la gagnante."],
  ] },
  { title: "Faire connaître", tips: [
    ["Écris d'abord à dix personnes", "Avant de publier partout, envoie un message personnel à dix personnes qui t'ont déjà posé la question."],
    ["Utilise ton statut WhatsApp", "Trois statuts sur la semaine du lancement : le problème, le produit, puis un vrai retour de client."],
    ["Montre ton produit en vidéo", "Une vidéo TikTok de 30 secondes qui montre l'intérieur de ton produit rassure plus qu'un long texte."],
  ] },
  { title: "Après la vente", tips: [
    ["Demande un avis", "Quelques jours après l'achat, demande à ton client ce qu'il en a pensé. Avec son accord, ses mots deviennent ta meilleure preuve."],
    ["Propose la suite", "Un client content achète plus facilement ton deuxième produit. Pense à une offre après achat dans ta page."],
    ["Regarde tes chiffres chaque semaine", "Visites, clics, ventes : ton tableau de bord te dit quelle page et quelle publication marchent le mieux."],
  ] },
];

export default function AstucesPage() {
  return (
    <>
      <div className="header-wrap"><SiteHeader /></div>
      <main className="page-head-wrap">
        <header className="page-head">
          <h1>Astuces</h1>
          <p>Des conseils courts pour créer, vendre et faire connaître tes produits. Touche une astuce pour la lire.</p>
        </header>
        {GROUPS.map((g) => (
          <section key={g.title} className="tips">
            <h2>{g.title}</h2>
            {g.tips.map(([q, a]) => (
              <details key={q} className="faq">
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </section>
        ))}
      </main>
      <SiteFooter />
    </>
  );
}
