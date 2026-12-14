// Contenu d'une page de vente générée par l'IA, règles de sécurité et consignes d'écriture.

export type Angle = "pain" | "gain" | "demo" | "proof" | "objection" | "local";

export const ANGLE_LIST: Angle[] = ["pain", "gain", "demo", "proof", "objection", "local"];

export const ANGLES: Record<Angle, { label: string; emotion: string; brief: string }> = {
  pain: {
    label: "Problème",
    emotion: "frustration puis soulagement",
    brief: "Ouvre sur la frustration précise du lecteur, avec ses mots à lui, puis montre que le produit la règle vite. Ton direct, phrases courtes, sentiment d'urgence sans exagérer.",
  },
  gain: {
    label: "Transformation",
    emotion: "ambition et fierté",
    brief: "Ouvre sur la situation future du lecteur une fois le résultat obtenu, de façon concrète et crédible. Fais-lui voir sa journée d'après. Ton chaleureux et inspirant.",
  },
  demo: {
    label: "Démonstration",
    emotion: "curiosité et clarté",
    brief: "Ouvre sur ce que le lecteur va voir et faire concrètement dans le produit, étape par étape. Ton calme et précis, comme une visite guidée.",
  },
  proof: {
    label: "Confiance",
    emotion: "confiance",
    brief: "Ouvre sur la méthode et le sérieux du produit : comment il est construit, ce qu'il couvre, l'engagement du créateur. N'invente ni témoignage ni chiffre : la confiance vient de la clarté et de la garantie.",
  },
  objection: {
    label: "Objections",
    emotion: "sécurité",
    brief: "Ouvre sur le doute principal du lecteur (prix, temps, niveau, peur d'être déçu) et réponds-y franchement. Écris 4 à 6 objections avec leur réponse. Ton rassurant.",
  },
  local: {
    label: "Proximité",
    emotion: "appartenance",
    brief: "Parle avec les réalités du lecteur en Afrique de l'Ouest : téléphone, petit budget, Mobile Money, connexion parfois lente, vie de famille et travail. Ton complice et fier, sans cliché.",
  },
};

export interface SalesPageContent {
  headline: string;
  subheadline: string;
  problem: string[];
  promise: string;
  benefits: string[];
  contents: string[];
  bonus: string | null;
  guarantee: string;
  faq: { q: string; a: string }[];
  cta: string;
  /** Situation avant / après, pour la section du même nom. */
  before?: string[];
  after?: string[];
  /** Doutes du lecteur et réponses franches. */
  objections?: { q: string; a: string }[];
  /** À qui le produit s'adresse, et à qui il ne s'adresse pas (honnêteté = confiance). */
  forWho?: string[];
  notForWho?: string[];
  /** Présentation du créateur, écrite par lui : l'IA ne l'invente jamais. */
  creatorName?: string;
  creatorBio?: string;
}

export interface ProductBrief {
  title: string;
  type: "file" | "course";
  priceXof: number;
  audience: string;
  problem: string;
  result: string;
  bonus?: string | null;
  /** Sommaire de la formation, noms des fichiers, etc. */
  outline?: string[];
  /** Application ou logiciel à installer : appareils (déclarés par le créateur ou déduits des fichiers envoyés). */
  platforms?: AppPlatform[];
  /** Fonctions principales et appareil nécessaire, écrits par le créateur. */
  appNotes?: string | null;
}

export type AppPlatform = "android" | "windows" | "mac";

const PLATFORM_LABEL: Record<AppPlatform, string> = { android: "Android", windows: "Windows", mac: "Mac" };

/** Consignes de page pour une application ou un logiciel : ce que l'acheteur veut savoir avant d'installer. */
export function softwareGuidance(platforms: AppPlatform[], appNotes?: string | null): string[] {
  if (!platforms.length) return [];
  const where = platforms.map((p) => PLATFORM_LABEL[p]).join(", ");
  const lines = [
    `C'est une application à installer, sur : ${where}. Présente-la comme une application, pas comme un document.`,
    "Montre ce que l'acheteur fait avec elle dès la première ouverture, et les tâches de tous les jours qu'elle lui simplifie.",
    `Dans les bénéfices ou le contenu, dis clairement sur quels appareils elle marche (${where}) et ce que l'acheteur reçoit : le fichier d'installation, à installer lui-même en quelques minutes.`,
    "Dans la FAQ, réponds simplement à : sur quel appareil ça marche ; comment l'installer (en 2 ou 3 étapes, sans mot technique) ; est-ce que c'est sûr (le fichier est analysé par l'antivirus de Maketia avant d'être vendu) ; pourquoi le téléphone ou l'ordinateur affiche un avertissement à l'installation (c'est normal pour une application installée hors des boutiques officielles, il suffit d'autoriser).",
    "N'invente ni numéro de version, ni taille, ni configuration minimale, ni mise à jour, ni fonction que le créateur n'a pas décrite. Ne promets pas de présence sur Play Store ou App Store.",
  ];
  if (appNotes) lines.push(`Fonctions et appareil nécessaire, selon le créateur : ${appNotes}`);
  return lines;
}

/**
 * Mots et tournures interdits : l'IA ne doit inventer ni témoignage, ni chiffre de résultat, ni garantie de gains.
 * Le créateur reste responsable de ce qu'il publie.
 */
const FORBIDDEN: { re: RegExp; why: string }[] = [
  { re: /t[ée]moign/i, why: "témoignage inventé" },
  { re: /\b\d[\d\s]*\s*(clients|élèves|eleves|personnes|acheteurs|étudiants)\b/i, why: "nombre de clients inventé" },
  { re: /\bgaranti[es]?\s+(de\s+)?(gagner|revenus?|gains?)/i, why: "promesse de gains garantis" },
  { re: /\b(gagne[rz]?|gagnez)\s+\d/i, why: "montant de gains promis" },
  { re: /\b\d+\s*%\s*(de\s+)?(réussite|reussite|succès|succes)/i, why: "taux de réussite inventé" },
];

export function auditContent(c: SalesPageContent): string[] {
  const texts = [
    c.headline,
    c.subheadline,
    c.promise,
    c.guarantee,
    c.cta,
    c.bonus ?? "",
    ...c.problem,
    ...c.benefits,
    ...c.contents,
    ...c.faq.flatMap((f) => [f.q, f.a]),
    ...(c.before ?? []),
    ...(c.after ?? []),
    ...(c.objections ?? []).flatMap((f) => [f.q, f.a]),
    ...(c.forWho ?? []),
    ...(c.notForWho ?? []),
    // La présentation du créateur est écrite par lui-même, sous sa responsabilité : pas contrôlée ici.
  ];
  const issues = new Set<string>();
  for (const t of texts) for (const f of FORBIDDEN) if (f.re.test(t)) issues.add(f.why);
  return [...issues];
}

/** Même contrôle sur un texte libre (par exemple le texte visible d'une page en code libre). */
export function auditText(text: string): string[] {
  return [...new Set(FORBIDDEN.filter((f) => f.re.test(text)).map((f) => f.why))];
}

export function validateShape(c: SalesPageContent): string[] {
  const errs: string[] = [];
  if (!c.headline || c.headline.length > 140) errs.push("Titre manquant ou trop long.");
  if (c.benefits.length < 3) errs.push("Il faut au moins 3 bénéfices.");
  if (c.faq.length < 3) errs.push("Il faut au moins 3 questions dans la FAQ.");
  if (!c.cta) errs.push("Bouton d'achat manquant.");
  return errs;
}

export function systemPrompt(): string {
  return [
    "Tu es un copywriter francophone spécialisé dans la vente de produits digitaux en Afrique de l'Ouest.",
    "Tu écris en français simple et direct, à la deuxième personne, avec des phrases courtes, pour une lecture sur téléphone.",
    "Les prix sont en francs CFA. Le paiement se fait par Wave, Orange Money, MTN, Moov ou carte.",
    "Règles absolues : n'invente aucun témoignage, aucun nombre de clients, aucun chiffre de résultat, aucun gain d'argent promis.",
    "Ne parle que de ce que le créateur a décrit. Si une information manque, reste général plutôt que d'inventer.",
    "Pour une application ou un logiciel, l'acheteur se demande d'abord : ça marche sur mon appareil ? c'est sûr ? comment je l'installe ? Réponds-y clairement.",
  ].join("\n");
}

export function userPrompt(brief: ProductBrief, angle: Angle, hookOnly = false): string {
  const app = (brief.platforms ?? []).length > 0;
  const kind = brief.type === "course" ? "formation vidéo" : app ? "application ou logiciel à installer" : "produit téléchargeable";
  const lines = [
    `Produit : ${brief.title} (${kind}), prix ${brief.priceXof} FCFA.`,
    `Pour qui : ${brief.audience}`,
    `Problème résolu : ${brief.problem}`,
    `Résultat obtenu : ${brief.result}`,
  ];
  if (brief.bonus) lines.push(`Bonus : ${brief.bonus}`);
  if (brief.outline?.length) lines.push(`Contenu : ${brief.outline.join(" ; ")}`);
  if (app && !hookOnly) lines.push(...softwareGuidance(brief.platforms ?? [], brief.appNotes));
  lines.push(`Angle de la page : ${ANGLES[angle].label}. Émotion visée : ${ANGLES[angle].emotion}. ${ANGLES[angle].brief}`);
  lines.push(
    hookOnly
      ? "Écris uniquement une nouvelle accroche : un titre (headline) et un sous-titre (subheadline) plus forts que les précédents. Remplis les autres champs avec ceux fournis."
      : "Écris la page de vente complète : titre, sous-titre, 3 à 5 points de douleur, la promesse, 4 à 6 bénéfices, le contenu, le bonus s'il existe (sinon null), une garantie honnête, 4 à 6 questions de FAQ, le texte du bouton d'achat, 3 phrases « avant » et 3 phrases « après » (la situation du lecteur avant et après le produit), 3 à 5 objections avec leur réponse, puis 3 phrases « c'est pour toi si » (forWho) et 2 ou 3 phrases honnêtes « ce n'est pas pour toi si » (notForWho), tirées seulement de ce que le créateur a décrit.",
  );
  return lines.join("\n");
}
