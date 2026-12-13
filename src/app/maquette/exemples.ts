// Exemple de produit et six pages écrites à la main pour la maquette publique.
// Aucun témoignage ni chiffre de résultat : seulement ce que le produit contient.

import type { Angle, SalesPageContent } from "@/lib/core/salespage.ts";

export const EXEMPLE_PRODUIT = { title: "Excel facile en 7 jours", type: "file" as const, priceXof: 5000 };

const contenu = [
  "Jour 1 : se repérer dans Excel sur ordinateur et sur téléphone",
  "Jour 2 : saisir, trier et filtrer une liste",
  "Jour 3 : les 10 formules qui servent tous les jours",
  "Jour 4 : un tableau de caisse pour une boutique",
  "Jour 5 : suivre ses dépenses du mois",
  "Jour 6 : faire un graphique propre",
  "Jour 7 : imprimer et partager sur WhatsApp",
];

const faq = [
  { q: "Je n'ai pas d'ordinateur, ça marche ?", a: "Oui. Chaque exercice est montré aussi sur l'application Excel du téléphone, qui est gratuite." },
  { q: "Comment je reçois le guide ?", a: "Juste après le paiement, tu reçois le lien de téléchargement par e-mail. Le guide est un PDF avec les fichiers d'exercices." },
  { q: "Je paie comment ?", a: "Par Wave, Orange Money, MTN, Moov ou carte bancaire." },
  { q: "Et si le guide ne me convient pas ?", a: "Écris au créateur dans les 7 jours : il te rembourse, sans discussion." },
];

const garantie = "Satisfait ou remboursé pendant 7 jours. Un message suffit.";
const bonus = "Le modèle de tableau de caisse prêt à remplir, offert avec le guide.";

// Photos libres de droits (licence Unsplash), à la place de la photo que le créateur ajoutera lui-même.
const photo = (id: string) => `https://images.unsplash.com/photo-${id}?w=900&q=80&auto=format&fit=crop`;
const PHOTOS: Record<Angle, string> = {
  pain: photo("1573496358007-6fe62e3d9010"),
  gain: photo("1604933762021-54a5858c9832"),
  demo: photo("1522529599102-193c0d76b5b6"),
  proof: photo("1573496800440-5c9c48a8d0f0"),
  objection: photo("1739300293504-234817eead52"),
  local: photo("1659422440915-d516c6dc932e"),
};

export function photoExemple(angle: Angle): string {
  return PHOTOS[angle];
}

export const EXEMPLES: { angle: Angle; content: SalesPageContent }[] = [
  {
    angle: "pain",
    content: {
      headline: "Marre de perdre des heures sur un tableau Excel ?",
      subheadline: "Tu copies, tu colles, tu recommences, et le total est encore faux. En 7 jours, tu fais tes tableaux seul, sans stress.",
      problem: [
        "Tu demandes toujours à quelqu'un de t'aider avec tes fichiers",
        "Tes totaux changent quand tu ajoutes une ligne",
        "Tu as honte d'ouvrir Excel devant ton chef",
        "Tu passes la soirée sur un fichier qui prend 10 minutes à d'autres",
      ],
      promise: "Une leçon courte par jour, un exercice concret, et à la fin tu n'as plus peur d'Excel.",
      benefits: ["Tes formules donnent enfin le bon résultat", "Tu gagnes ton temps du soir", "Tu ne dépends plus de personne", "Tu peux montrer ton fichier la tête haute"],
      contents: contenu,
      bonus,
      guarantee: garantie,
      faq,
      cta: "Je règle mon problème Excel",
      before: ["Je recopie tout à la main", "Mon total est faux et je ne sais pas pourquoi", "J'évite les fichiers Excel"],
      after: ["Mes formules calculent pour moi", "Je trouve l'erreur en deux minutes", "Je propose moi-même de faire le tableau"],
    },
  },
  {
    angle: "gain",
    content: {
      headline: "Deviens la personne qui maîtrise Excel au bureau",
      subheadline: "Imagine : on t'envoie un fichier, tu l'ouvres, et tu sais quoi faire. Ce guide t'y amène en une semaine.",
      problem: ["Les offres d'emploi demandent Excel", "Ta petite activité mérite des comptes clairs", "Tu veux être plus rapide que tes collègues"],
      promise: "Sept jours pour passer de débutant à quelqu'un d'autonome et sûr de lui.",
      benefits: ["Ajouter « Excel » à ton CV sans mentir", "Présenter des chiffres propres à ton chef ou ton client", "Gérer la caisse de ta boutique en quelques clics", "Avoir confiance devant n'importe quel tableau"],
      contents: contenu,
      bonus,
      guarantee: garantie,
      faq,
      cta: "Je commence ma semaine Excel",
      before: ["Je dis « je me débrouille » en entretien", "Je fais mes comptes dans un cahier", "Je suis lent sur les fichiers"],
      after: ["J'écris « Excel » sur mon CV", "Mes comptes sont clairs et à jour", "Je finis mes tableaux avant les autres"],
    },
  },
  {
    angle: "demo",
    content: {
      headline: "Voici exactement ce que tu vas faire en 7 jours",
      subheadline: "Pas de théorie : un fichier d'exercice par jour, avec les captures d'écran de chaque clic, sur ordinateur et sur téléphone.",
      problem: ["Les vidéos YouTube vont trop vite", "Les livres parlent de fonctions dont tu n'as pas besoin"],
      promise: "Tu ouvres le fichier du jour, tu suis les captures, tu vérifies ton résultat avec le corrigé.",
      benefits: ["Un PDF clair, page par page", "Sept fichiers d'exercices avec corrigés", "Chaque étape montrée en capture d'écran", "Utilisable sur téléphone"],
      contents: contenu,
      bonus,
      guarantee: garantie,
      faq,
      cta: "Je veux voir le guide",
    },
  },
  {
    angle: "proof",
    content: {
      headline: "Une méthode simple, construite pour les vrais débutants",
      subheadline: "Chaque leçon part d'une situation de tous les jours : une caisse, un budget, une liste de clients. Rien d'inutile.",
      problem: ["Tu as déjà essayé d'apprendre seul et abandonné", "Tu ne sais pas par où commencer"],
      promise: "Une progression pensée pour qu'aucun jour ne dépasse 30 minutes, et un engagement clair : satisfait ou remboursé.",
      benefits: ["Une leçon par jour, jamais plus de 30 minutes", "Des exemples tirés de la vie d'ici", "Des corrigés pour vérifier seul", "Un remboursement simple si ça ne te convient pas"],
      contents: contenu,
      bonus,
      guarantee: "Le créateur s'engage : si le guide ne t'aide pas, tu es remboursé dans les 7 jours, sur simple message.",
      faq,
      cta: "Je fais confiance à la méthode",
    },
  },
  {
    angle: "objection",
    content: {
      headline: "« Excel, ce n'est pas pour moi » ? Parlons-en.",
      subheadline: "Pas le temps, pas d'ordinateur, peur de ne pas comprendre : voici des réponses franches avant que tu décides.",
      problem: ["Tu crois qu'il faut être bon en maths", "Tu penses manquer de temps"],
      promise: "Tu peux commencer aujourd'hui, à ton rythme, et être remboursé si ça ne marche pas pour toi.",
      benefits: ["Pas besoin d'être fort en maths", "30 minutes par jour suffisent", "Le téléphone suffit", "Remboursé si tu n'es pas satisfait"],
      contents: contenu,
      bonus,
      guarantee: garantie,
      faq,
      cta: "J'essaie sans risque",
      objections: [
        { q: "Je suis nul en maths", a: "Excel fait les calculs à ta place. Tu apprends juste à lui dire quoi calculer." },
        { q: "Je n'ai pas le temps", a: "Chaque jour prend moins de 30 minutes. Tu peux le faire le soir ou dans le gbaka." },
        { q: "5 000 FCFA, c'est une somme", a: "C'est le prix d'un repas pour deux. Et si le guide ne t'aide pas, tu es remboursé." },
        { q: "Et si je bloque ?", a: "Chaque exercice a son corrigé, et tu peux écrire au créateur par e-mail." },
      ],
    },
  },
  {
    angle: "local",
    content: {
      headline: "Excel pour ta boutique, ton bureau et ta tontine",
      subheadline: "Un guide fait ici, pour nous : exemples en FCFA, captures sur téléphone, et paiement en Mobile Money.",
      problem: ["Tes comptes de boutique sont dans un cahier", "La tontine se calcule à la main et ça crée des disputes", "Au bureau, on te demande des tableaux propres"],
      promise: "Sept jours pour tenir tes comptes en FCFA comme un pro, depuis ton téléphone.",
      benefits: ["Tableau de caisse en FCFA prêt à l'emploi", "Suivi de tontine clair pour tout le groupe", "Fichiers partageables sur WhatsApp", "Fonctionne sur un petit téléphone"],
      contents: contenu,
      bonus,
      guarantee: garantie,
      faq,
      cta: "Je paie avec Mobile Money",
      before: ["Les comptes dans un cahier", "Les disputes sur la tontine", "Les fichiers qui ne s'ouvrent pas sur WhatsApp"],
      after: ["Une caisse claire en FCFA", "Un tableau de tontine que tout le monde comprend", "Un PDF propre envoyé en un clic"],
    },
  },
];

/** Exemple de ce que l'IA propose pour les offres complémentaires (écrit à la main pour la maquette). */
export const EXEMPLE_OFFRES = {
  remainingPain: "Après le guide, l'acheteur sait faire ses tableaux, mais il doit encore créer chaque modèle lui-même pour son activité.",
  bump: { title: "Pack de 10 modèles prêts à remplir", pitch: "Caisse, stock, tontine, budget, factures : ouvre, remplis, c'est fini.", priceXof: 1500 },
  upsell: { title: "Atelier en direct : ton tableau sur mesure", pitch: "Une séance d'une heure en groupe pour construire le tableau de ton activité avec le créateur.", priceXof: 10000 },
};
