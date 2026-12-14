import Link from "next/link";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SiteFooter } from "@/components/SiteFooter.tsx";
import { SiteHeader } from "@/components/landing/SiteHeader.tsx";
import { CopyButton } from "@/app/tableau-de-bord/affiliation/CopyButton.tsx";

export const metadata: Metadata = {
  title: "Astuces",
  description: "Des astuces pas à pas pour créer tes visuels avec l'IA, relier Claude à Maketia et vendre sur WhatsApp et TikTok.",
  alternates: { canonical: "/astuces" },
};

type Tip = { title: string; steps: ReactNode[]; prompt?: string; note?: string };

const GROUPS: { title: string; tips: Tip[] }[] = [
  { title: "Tes visuels et tes textes avec l'IA", tips: [
    {
      title: "Faire une affiche pro sans savoir utiliser Canva",
      steps: [
        "Sur Pinterest, cherche par exemple « affiche formation en ligne » ou « flyer promo minimaliste ».",
        "Garde un design qui te plaît et qui fait passer le même message que toi. Enregistre l'image.",
        "Ouvre ChatGPT ou Gemini, envoie l'image avec ta photo et ton logo si tu en as, puis colle la demande ci-dessous.",
      ],
      prompt: "Inspire-toi du style de cette affiche (couleurs, mise en page, typographie) pour créer la mienne, au format carré 1080 × 1080. Remplace le titre par « [ton titre] », le texte par « [ta phrase] », la photo par celle que je t'envoie et le prix par « [ton prix] FCFA ». Retire tout logo et tout nom qui ne sont pas les miens. Garde un rendu propre et professionnel.",
      note: "Inspire-toi, ne recopie pas : change les textes, la photo et retire les marques des autres.",
    },
    {
      title: "Écrire tes publications avec ta propre voix",
      steps: [
        "Copie deux ou trois de tes anciennes publications qui ont bien marché.",
        "Colle-les dans ton IA avec la demande ci-dessous.",
      ],
      prompt: "Voici trois de mes publications. Analyse ma façon d'écrire (longueur, ton, mots que j'utilise). Écris ensuite trois publications dans le même style pour annoncer mon produit « [nom] » à [prix] FCFA. Pas de promesses de gains, pas d'emojis en trop.",
    },
    {
      title: "Transformer une note vocale en guide PDF",
      steps: [
        "Enregistre-toi pendant que tu expliques ton sujet, comme à un ami.",
        "Donne l'enregistrement à ChatGPT ou Gemini avec la demande ci-dessous.",
        "Colle le résultat dans Google Docs, relis-le, puis Fichier › Télécharger › PDF.",
      ],
      prompt: "Transcris cet audio, puis transforme-le en guide clair : un titre, une introduction courte, des chapitres avec des étapes numérotées, et une page « À retenir » à la fin. Garde mes exemples et mes mots.",
    },
    {
      title: "Mettre la couverture de ton e-book sur un téléphone",
      steps: [
        "Prends la couverture de ton e-book (nos modèles sont dans Ressources).",
        "Envoie-la à ton IA avec la demande ci-dessous. L'image donne envie et montre ce que l'acheteur reçoit.",
      ],
      prompt: "Place cette couverture d'e-book sur l'écran d'un téléphone posé sur une table en bois, lumière naturelle douce, fond flou. Ne change pas le texte de la couverture.",
    },
  ] },
  { title: "Gagner du temps avec Maketia", tips: [
    {
      title: "Relier Claude à Maketia, même avec un compte gratuit",
      steps: [
        <>Dans ton tableau de bord Maketia : Réglages › « Connecter ton IA » › « Créer une adresse pour mon IA ». Copie l'adresse.</>,
        "Sur claude.ai depuis un ordinateur : Personnaliser › Connecteurs › + Ajouter › « Ajouter un connecteur personnalisé ».",
        "Colle l'adresse, clique sur Continuer, choisis « Sans connexion » comme méthode, puis Ajouter.",
        "Dans une nouvelle discussion, demande par exemple :",
      ],
      prompt: "Avec Maketia, liste mes produits, puis écris une nouvelle page de vente pour le premier, angle Transformation.",
      note: "Un compte Claude gratuit accepte un connecteur personnalisé : garde-le pour Maketia. Garde ton adresse pour toi, elle donne accès à tes produits.",
    },
    {
      title: "Laisser ton IA choisir ta meilleure page",
      steps: [
        "Une fois Claude relié, attends quelques jours de visites sur tes pages en test.",
        "Demande-lui de comparer et de garder la meilleure :",
      ],
      prompt: "Avec Maketia, compare les pages de mon produit « [nom] » sur les 30 derniers jours. Dis-moi laquelle vend le mieux et pourquoi, puis mets-la seule en ligne.",
    },
  ] },
  { title: "Vendre sur WhatsApp et TikTok", tips: [
    {
      title: "Un message d'accueil qui vend tout seul",
      steps: [
        "Dans WhatsApp Business : Outils pour les professionnels › Message d'accueil.",
        "Colle un texte court avec le lien de ta page Maketia. Chaque nouveau contact le reçoit automatiquement.",
      ],
      prompt: "Bonjour et merci de ton message ! Si tu veux [résultat promis], mon guide « [nom] » est ici : [ton lien Maketia]. Tu paies par Wave, Orange Money, MTN ou Moov et tu le reçois tout de suite par e-mail.",
    },
    {
      title: "Trouver ce que les gens cherchent sur TikTok",
      steps: [
        "Tape ton sujet dans la recherche TikTok et regarde les suggestions qui s'affichent : ce sont des questions réelles.",
        "Ouvre les vidéos qui en parlent et lis les commentaires : note les questions qui reviennent.",
        "Chaque question qui revient peut devenir une vidéo, un chapitre ou un nouveau produit.",
      ],
    },
  ] },
];

export default function AstucesPage() {
  return (
    <>
      <div className="header-wrap"><SiteHeader /></div>
      <main className="page-head-wrap">
        <header className="page-head">
          <h1>Astuces</h1>
          <p>Des méthodes pas à pas, avec des demandes à copier pour ton IA. Touche une astuce pour l'ouvrir.</p>
        </header>
        {GROUPS.map((g) => (
          <section key={g.title} className="tips">
            <h2>{g.title}</h2>
            {g.tips.map((t) => (
              <details key={t.title} className="faq tip">
                <summary>{t.title}</summary>
                <ol>{t.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
                {t.prompt && (
                  <div className="prompt">
                    <span className="prompt-label">Demande à copier</span>
                    <p>{t.prompt}</p>
                    <CopyButton text={t.prompt} />
                  </div>
                )}
                {t.note && <p className="tip-note">{t.note}</p>}
              </details>
            ))}
          </section>
        ))}
        <p className="center muted small">Tu veux d'autres modèles ? Va voir les <Link href="/ressources">ressources gratuites</Link>.</p>
      </main>
      <SiteFooter />
    </>
  );
}
