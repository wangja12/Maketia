// Format commun des pages de vente : un modèle (template) = un thème visuel + une recette de sections.
// Le même format sert à l'IA de Maketia, au serveur MCP et à la future place de marché de modèles :
// un modèle se décrit en JSON, se valide ici, et ne contient jamais de code exécutable.

import type { Angle } from "./salespage.ts";

export type SectionType =
  | "hero"
  | "problem"
  | "promise"
  | "beforeAfter"
  | "benefits"
  | "contents"
  | "objections"
  | "bonus"
  | "guarantee"
  | "price"
  | "faq"
  | "facts"
  | "how"
  | "pay"
  | "ctaband"
  // Ajouts du 14 déc. 2026 (validés par Wang-Ja) : chaque bloc n'apparaît que s'il a un vrai contenu.
  | "fit"
  | "creator"
  | "sample"
  | "reviews";

export interface SectionSpec {
  type: SectionType;
  /** Variante de mise en page de la section, par exemple « bold » ou « split » pour le héros. */
  variant: string;
  hidden?: boolean;
}

export interface Theme {
  id: string;
  name: string;
  /** Émotion visée, en mots simples. */
  mood: string;
  dark: boolean;
  bg: string;
  surface: string;
  text: string;
  muted: string;
  border: string;
  accent: string;
  accentText: string;
  /** Police des titres : sans (Outfit), serif (Playfair Display) ou impact (Anton). */
  headFont: "sans" | "serif" | "impact";
  headUpper: boolean;
  radius: number;
  /** Motif de fond du héros. */
  pattern: "none" | "glow" | "stripes" | "dots" | "wax" | "grid" | "spot" | "sky" | "sunset" | "blob" | "paper";
  /** Fin du grand titre mise en valeur : italique à empattement, surligneur, couleur, ou rien. */
  accentWords?: "serif" | "marker" | "color" | "none";
  /** Boutons en forme de pilule. */
  pill?: boolean;
  /** Sections posées comme des cartes blanches sur un fond doux. */
  cards?: boolean;
}

/** Style d'ensemble d'une page : typographie, formes et façon de raconter. Indépendant de la couleur. */
export const STYLES = ["classique", "editorial", "lettre", "bento", "cinema", "programme"] as const;
export type PageStyle = (typeof STYLES)[number];
export const STYLE_LABELS: Record<PageStyle, string> = {
  classique: "Classique",
  editorial: "Éditorial",
  lettre: "Lettre",
  bento: "Mosaïque",
  cinema: "Cinéma",
  programme: "Programme",
};

export interface Template {
  id: string;
  name: string;
  angle: Angle;
  themeId: string;
  style: PageStyle;
  sections: SectionSpec[];
  /** Auteur : « maketia » pour les modèles fournis ; un identifiant de créateur pour la place de marché. */
  author: string;
}

/** Ce qui est enregistré avec chaque variante de page. */
export interface PageDesign {
  v: 1;
  templateId: string;
  themeId: string;
  /** Style d'ensemble (absent sur les pages enregistrées avant les styles : « classique »). */
  style?: PageStyle;
  /** Couleur principale choisie par le créateur, à la place de celle du thème. */
  accent?: string | null;
  /** Images choisies par le créateur (adresse https ou image envoyée sur Maketia), facultatives :
   *  haut de page, présentation, questions. Sans image, l'emplacement est simplement absent de la page. */
  heroImage?: string | null;
  aboutImage?: string | null;
  faqImage?: string | null;
  /** Photo du créateur, pour le bloc « Qui a créé ce produit ». */
  creatorImage?: string | null;
  /** Longueur de la page : « auto » suit le prix ; absent = toutes les sections (pages enregistrées avant). */
  length?: PageLength;
  sections: SectionSpec[];
}

/** Longueur de page. Recherche CXL : plus le prix est élevé, plus l'acheteur a besoin d'informations avant de payer. */
export const LENGTHS = ["auto", "court", "moyen", "long"] as const;
export type PageLength = (typeof LENGTHS)[number];
export const LENGTH_LABELS: Record<PageLength, string> = {
  auto: "Selon le prix",
  court: "Courte",
  moyen: "Moyenne",
  long: "Longue",
};
/** Seuils de la longueur automatique, en FCFA. */
export const LENGTH_THRESHOLDS = { moyen: 5000, long: 25000 } as const;

/** Longueur réelle d'une page, d'après le réglage et le prix. */
export function effectiveLength(length: PageLength | undefined, priceXof: number): Exclude<PageLength, "auto"> {
  if (!length) return "long";
  if (length !== "auto") return length;
  if (priceXof >= LENGTH_THRESHOLDS.long) return "long";
  if (priceXof >= LENGTH_THRESHOLDS.moyen) return "moyen";
  return "court";
}

/** Sections gardées pour chaque longueur. Ce qui aide à décider (contenu, gains, avis, questions, prix) reste toujours. */
const SECTION_TIER: Record<SectionType, 0 | 1 | 2> = {
  hero: 0, benefits: 0, contents: 0, price: 0, faq: 0, reviews: 0, pay: 0,
  problem: 1, fit: 1, sample: 1, creator: 1, promise: 1, facts: 1, how: 1, bonus: 1, guarantee: 1,
  beforeAfter: 2, objections: 2, ctaband: 2,
};
const TIER_OF: Record<Exclude<PageLength, "auto">, number> = { court: 0, moyen: 1, long: 2 };

/** La section est-elle gardée à cette longueur de page ? */
export function keptAtLength(type: SectionType, length: PageLength | undefined, priceXof: number): boolean {
  return SECTION_TIER[type] <= TIER_OF[effectiveLength(length, priceXof)];
}

/** Ajoute les blocs « pour qui », « extrait », « créateur » et « avis » à une liste qui ne les a pas encore,
 *  à leur place logique. Ils restent invisibles tant qu'ils n'ont pas de contenu. */
export function withExtraSections(sections: SectionSpec[]): SectionSpec[] {
  const out = [...sections];
  const has = (t: SectionType) => out.some((s) => s.type === t);
  const at = (t: SectionType) => out.findIndex((s) => s.type === t);
  const insertAfter = (spec: SectionSpec, after: SectionType[]) => {
    for (const t of after) {
      const i = at(t);
      if (i >= 0) return void out.splice(i + 1, 0, spec);
    }
    out.splice(Math.min(1, out.length), 0, spec);
  };
  const insertBefore = (spec: SectionSpec, before: SectionType) => {
    const i = at(before);
    if (i >= 0) out.splice(i, 0, spec);
    else out.push(spec);
  };
  if (!has("fit")) insertAfter({ type: "fit", variant: "columns" }, ["problem", "beforeAfter", "hero"]);
  if (!has("sample")) insertAfter({ type: "sample", variant: "card" }, ["contents", "benefits", "hero"]);
  if (!has("creator")) insertBefore({ type: "creator", variant: "card" }, "price");
  if (!has("reviews")) insertBefore({ type: "reviews", variant: "list" }, "price");
  return out;
}

export const EMOTIONS: Record<Angle, { emotion: string; promise: string }> = {
  pain: { emotion: "Frustration, puis soulagement", promise: "Nomme la douleur, montre la sortie." },
  gain: { emotion: "Ambition et fierté", promise: "Fait voir la vie d'après." },
  demo: { emotion: "Curiosité et clarté", promise: "Montre le produit de l'intérieur." },
  proof: { emotion: "Confiance", promise: "Parcours du créateur et engagement clair." },
  objection: { emotion: "Sécurité", promise: "Lève le doute avant qu'il bloque l'achat." },
  local: { emotion: "Appartenance", promise: "Parle avec les réalités d'ici." },
};

export const THEMES: Theme[] = [
  // Thèmes sobres (déc. 2026) : fond neutre, une seule couleur d'accent, arrondis de 6 px au plus.
  { id: "nuit", name: "Nuit", mood: "tension", dark: true, bg: "#111112", surface: "#1a1a1c", text: "#f4f4f2", muted: "#a3a39e", border: "#2c2c30", accent: "#ff4d2e", accentText: "#ffffff", headFont: "impact", headUpper: true, radius: 6, pattern: "none", accentWords: "color" },
  { id: "braise", name: "Braise", mood: "colère froide", dark: true, bg: "#16120f", surface: "#211b17", text: "#f7f1ea", muted: "#b9ab9c", border: "#352b24", accent: "#e8792b", accentText: "#16120f", headFont: "sans", headUpper: false, radius: 6, pattern: "none", accentWords: "color" },
  { id: "aube", name: "Aube", mood: "ambition", dark: false, bg: "#ffffff", surface: "#ffffff", text: "#1b1a17", muted: "#66625a", border: "#e6e3dc", accent: "#9a6a12", accentText: "#ffffff", headFont: "serif", headUpper: false, radius: 6, pattern: "none", accentWords: "serif" },
  { id: "ciel", name: "Ciel", mood: "élan", dark: false, bg: "#ffffff", surface: "#ffffff", text: "#0f172a", muted: "#5b6474", border: "#e2e6ee", accent: "#1d4ed8", accentText: "#ffffff", headFont: "sans", headUpper: false, radius: 6, pattern: "none", accentWords: "serif" },
  { id: "studio", name: "Studio", mood: "clarté", dark: false, bg: "#ffffff", surface: "#ffffff", text: "#111111", muted: "#62625f", border: "#e7e5e4", accent: "#111111", accentText: "#ffffff", headFont: "sans", headUpper: false, radius: 6, pattern: "none", accentWords: "serif" },
  { id: "atelier", name: "Atelier", mood: "curiosité", dark: false, bg: "#fafaf8", surface: "#ffffff", text: "#16161d", muted: "#5f5f6b", border: "#e6e6e1", accent: "#3434c8", accentText: "#ffffff", headFont: "sans", headUpper: false, radius: 6, pattern: "none", accentWords: "color" },
  { id: "papier", name: "Papier", mood: "sérieux", dark: false, bg: "#faf8f3", surface: "#ffffff", text: "#24211c", muted: "#6f685c", border: "#e8e2d6", accent: "#7a1f1f", accentText: "#ffffff", headFont: "serif", headUpper: false, radius: 6, pattern: "none", accentWords: "serif" },
  { id: "marine", name: "Marine", mood: "confiance", dark: true, bg: "#0e1826", surface: "#152234", text: "#f2f5fa", muted: "#a2b0c2", border: "#233349", accent: "#d9b44a", accentText: "#0e1826", headFont: "serif", headUpper: false, radius: 6, pattern: "none", accentWords: "serif" },
  { id: "menthe", name: "Menthe", mood: "apaisement", dark: false, bg: "#ffffff", surface: "#ffffff", text: "#10221a", muted: "#56675f", border: "#e1e8e4", accent: "#0b6e4b", accentText: "#ffffff", headFont: "sans", headUpper: false, radius: 6, pattern: "none", accentWords: "serif" },
  { id: "coton", name: "Coton", mood: "douceur", dark: false, bg: "#fffdfb", surface: "#ffffff", text: "#2b1a20", muted: "#74626a", border: "#efe6e8", accent: "#a3204f", accentText: "#ffffff", headFont: "serif", headUpper: false, radius: 6, pattern: "none", accentWords: "serif" },
  { id: "wax", name: "Wax", mood: "fierté d'ici", dark: false, bg: "#fbf7f0", surface: "#ffffff", text: "#22160b", muted: "#6f5c49", border: "#ebe1d2", accent: "#b93c12", accentText: "#ffffff", headFont: "impact", headUpper: true, radius: 6, pattern: "none", accentWords: "color" },
  { id: "savane", name: "Savane", mood: "chaleur", dark: true, bg: "#1d160f", surface: "#272017", text: "#f7efe3", muted: "#c1b19b", border: "#3a2f22", accent: "#e3a32b", accentText: "#1d160f", headFont: "sans", headUpper: false, radius: 6, pattern: "none", accentWords: "color" },
  { id: "minuit", name: "Minuit", mood: "tension maîtrisée", dark: true, bg: "#0e0e10", surface: "#18181b", text: "#f5f5f3", muted: "#a4a4a0", border: "#2a2a2e", accent: "#ff5a36", accentText: "#140705", headFont: "sans", headUpper: false, radius: 6, pattern: "none", accentWords: "serif" },
  { id: "aurore", name: "Aurore", mood: "élan léger", dark: false, bg: "#ffffff", surface: "#ffffff", text: "#0f1729", muted: "#566074", border: "#e3e7ee", accent: "#2350d8", accentText: "#ffffff", headFont: "sans", headUpper: false, radius: 6, pattern: "none", accentWords: "serif" },
  { id: "sable", name: "Sable", mood: "calme éditorial", dark: false, bg: "#f6f2ea", surface: "#fffdf8", text: "#2a2119", muted: "#6c5d4d", border: "#e4d9c8", accent: "#7c4a2d", accentText: "#ffffff", headFont: "serif", headUpper: false, radius: 6, pattern: "none", accentWords: "serif" },
  { id: "ardoise", name: "Ardoise", mood: "autorité tranquille", dark: false, bg: "#f7f7f4", surface: "#ffffff", text: "#141414", muted: "#5c5c57", border: "#e2e2dc", accent: "#2f6b4f", accentText: "#ffffff", headFont: "serif", headUpper: false, radius: 6, pattern: "none", accentWords: "serif" },
  { id: "lilas", name: "Lilas", mood: "rassurant", dark: false, bg: "#ffffff", surface: "#ffffff", text: "#1b1730", muted: "#5e5a72", border: "#e7e5ee", accent: "#5b3fd6", accentText: "#ffffff", headFont: "sans", headUpper: false, radius: 6, pattern: "none", accentWords: "serif" },
  { id: "citron", name: "Encre", mood: "franchise", dark: false, bg: "#f7f7f2", surface: "#ffffff", text: "#141414", muted: "#5a5a55", border: "#e3e3dc", accent: "#141414", accentText: "#ffffff", headFont: "sans", headUpper: false, radius: 6, pattern: "none", accentWords: "serif" },
  { id: "lavande", name: "Lavande", mood: "envie d'avancer", dark: false, bg: "#ffffff", surface: "#ffffff", text: "#1a1630", muted: "#5f5b74", border: "#e7e5ef", accent: "#5a3fd0", accentText: "#ffffff", headFont: "sans", headUpper: false, radius: 6, pattern: "none", accentWords: "serif" },
  { id: "encre", name: "Nuit et or", mood: "curiosité vive", dark: true, bg: "#121433", surface: "#1a1d42", text: "#f5f4ff", muted: "#b2b0d2", border: "#2a2d5c", accent: "#f5c518", accentText: "#121433", headFont: "sans", headUpper: false, radius: 6, pattern: "none", accentWords: "color" },
  { id: "foret", name: "Forêt", mood: "confiance calme", dark: false, bg: "#f6f8f5", surface: "#ffffff", text: "#13241a", muted: "#566a5d", border: "#dfe6e0", accent: "#1f6b45", accentText: "#ffffff", headFont: "sans", headUpper: false, radius: 6, pattern: "none", accentWords: "serif" },
  { id: "corail", name: "Brique", mood: "franchise rassurante", dark: false, bg: "#ffffff", surface: "#ffffff", text: "#22140f", muted: "#6c5a53", border: "#ece4e0", accent: "#c23d22", accentText: "#ffffff", headFont: "sans", headUpper: false, radius: 6, pattern: "none", accentWords: "color" },
  { id: "orangine", name: "Orange", mood: "chaleur d'ici", dark: false, bg: "#fffaf3", surface: "#ffffff", text: "#23160b", muted: "#6c5747", border: "#efe3d4", accent: "#c2560c", accentText: "#ffffff", headFont: "sans", headUpper: false, radius: 6, pattern: "none", accentWords: "color" },
  // Couleurs proposées aux créateurs (déc. 2026, demande de Wang-Ja) : cinq teintes sobres et haut de gamme,
  // fond blanc, texte presque noir. Les thèmes plus haut ne servent plus qu'aux pages déjà enregistrées.
  { id: "prestige-marine", name: "Marine", mood: "confiance", dark: false, bg: "#ffffff", surface: "#ffffff", text: "#121620", muted: "#5a606b", border: "#e4e6ea", accent: "#1d3557", accentText: "#ffffff", headFont: "sans", headUpper: true, radius: 6, pattern: "none", accentWords: "none" },
  { id: "prestige-foret", name: "Forêt", mood: "sérénité", dark: false, bg: "#ffffff", surface: "#ffffff", text: "#121a16", muted: "#59645e", border: "#e3e7e4", accent: "#1e4d3a", accentText: "#ffffff", headFont: "sans", headUpper: true, radius: 6, pattern: "none", accentWords: "none" },
  { id: "prestige-bordeaux", name: "Bordeaux", mood: "exigence", dark: false, bg: "#ffffff", surface: "#ffffff", text: "#1a1214", muted: "#655b5d", border: "#ebe5e6", accent: "#7b1e2f", accentText: "#ffffff", headFont: "sans", headUpper: true, radius: 6, pattern: "none", accentWords: "none" },
  { id: "prestige-graphite", name: "Graphite", mood: "sobriété", dark: false, bg: "#ffffff", surface: "#ffffff", text: "#141414", muted: "#5e5e5b", border: "#e5e5e2", accent: "#1f1f1f", accentText: "#ffffff", headFont: "sans", headUpper: true, radius: 6, pattern: "none", accentWords: "none" },
  { id: "prestige-bronze", name: "Bronze", mood: "chaleur maîtrisée", dark: false, bg: "#ffffff", surface: "#ffffff", text: "#1c1611", muted: "#665d54", border: "#ebe5de", accent: "#7a4b23", accentText: "#ffffff", headFont: "sans", headUpper: true, radius: 6, pattern: "none", accentWords: "none" },
  { id: "solaire", name: "Solaire", mood: "chaleur d'ici", dark: false, bg: "#fffaf3", surface: "#ffffff", text: "#2b1608", muted: "#6e5240", border: "#efe0cf", accent: "#b4410e", accentText: "#ffffff", headFont: "serif", headUpper: false, radius: 6, pattern: "none", accentWords: "serif" },
];

/** Recettes de page : la structure validée par Wang-Ja (sa page de référence) déclinée en vraies mises en page
 *  différentes. Toutes gardent les mêmes règles : sur-titre de couleur, titres en capitales, images du créateur,
 *  icônes pleines, pas de badges. L'angle change les textes ; le thème change la couleur ; la recette change la mise en page. */
const R = (...specs: [SectionType, string][]): SectionSpec[] => specs.map(([type, variant]) => ({ type, variant }));
const RECIPE_LIST: { key: string; name: string; style?: PageStyle; sections: SectionSpec[] }[] = [
  // A : la page de référence (texte et image, présentation, questions, gains, offre).
  { key: "a", name: "Référence", sections: R(["hero", "split"], ["contents", "steps"], ["faq", "accordion"], ["benefits", "grid"], ["price", "box"]) },
  // B : ouvre sur la douleur, puis le programme pas à pas, les doutes, une offre en deux colonnes.
  { key: "b", name: "Problème", sections: R(["hero", "band"], ["problem", "cards"], ["contents", "timeline"], ["benefits", "list"], ["objections", "cards"], ["price", "split"], ["faq", "columns"]) },
  // C : la transformation, avant et après, gains chiffrés, offre sur bande de couleur.
  { key: "c", name: "Transformation", sections: R(["hero", "center"], ["beforeAfter", "columns"], ["benefits", "numbers"], ["contents", "cards"], ["faq", "accordion"], ["price", "band"]) },
  // D : montrer le produit, image d'abord, étapes, puis un dernier appel avant l'offre.
  { key: "d", name: "Démonstration", sections: R(["hero", "mirror"], ["contents", "timeline"], ["benefits", "grid"], ["ctaband", "photo"], ["faq", "columns"], ["price", "box"]) },
  // E : courte, pour un petit prix : promesse, gains, offre, questions.
  { key: "e", name: "Courte", sections: R(["hero", "center"], ["benefits", "list"], ["price", "box"], ["faq", "accordion"]) },
  // F : complète, pour un prix plus élevé : tout ce qui rassure avant de payer.
  { key: "f", name: "Complète", sections: R(["hero", "split"], ["problem", "cards"], ["beforeAfter", "columns"], ["contents", "cards"], ["benefits", "numbers"], ["objections", "cards"], ["price", "split"], ["faq", "accordion"]) },
  // Styles nouveaux (14 déc. 2026, demande de Wang-Ja : « rien à voir avec les 6 ») : chacun change la typographie,
  // les formes et la façon de raconter, pas seulement l'ordre des sections.
  // G : magazine. Titres à empattement en minuscules, filets fins, sommaire comme dans un livre, colonne de lecture.
  { key: "g", name: "Éditorial", style: "editorial", sections: R(["hero", "editorial"], ["problem", "quote"], ["contents", "toc"], ["benefits", "rules"], ["price", "ticket"], ["faq", "rules"]) },
  // H : lettre du créateur. Une seule colonne étroite, ton de conversation, prix dans le fil du texte, P.S. à la fin.
  { key: "h", name: "Lettre", style: "lettre", sections: R(["hero", "letter"], ["problem", "letter"], ["contents", "letter"], ["benefits", "letter"], ["price", "letter"], ["faq", "ps"]) },
  // I : mosaïque. Tuiles de tailles différentes, coins arrondis, comme une page de produit moderne.
  { key: "i", name: "Mosaïque", style: "bento", sections: R(["hero", "bento"], ["benefits", "bento"], ["contents", "bento"], ["price", "bento"], ["faq", "accordion"]) },
  // J : cinéma. Fond sombre, grande image plein écran derrière le titre, gros chiffres.
  { key: "j", name: "Cinéma", style: "cinema", sections: R(["hero", "cinema"], ["problem", "quote"], ["benefits", "numbers"], ["contents", "timeline"], ["faq", "accordion"], ["price", "box"]) },
  // K : programme. Comme une fiche de formation d'université : bandeau photo, fiche d'infos, titres en marge.
  { key: "k", name: "Programme", style: "programme", sections: R(["hero", "program"], ["contents", "syllabus"], ["benefits", "list"], ["faq", "columns"], ["price", "box"]) },
];
/** Recette la plus adaptée à chaque angle, mise en premier pour cet angle. */
const ANGLE_RECIPE: Record<Angle, string> = { pain: "b", gain: "c", demo: "d", proof: "a", objection: "f", local: "e" };

/** Les seules couleurs proposées : peu de choix, toutes sobres, pour inspirer confiance. */
export const PALETTE_IDS = ["prestige-marine", "prestige-foret", "prestige-bordeaux", "prestige-graphite", "prestige-bronze"] as const;
/** Couleur de départ selon l'angle (le créateur peut en choisir une autre parmi les cinq). */
const ANGLE_PALETTE: Record<Angle, string> = {
  pain: "prestige-bordeaux",
  gain: "prestige-marine",
  demo: "prestige-graphite",
  proof: "prestige-foret",
  objection: "prestige-marine",
  local: "prestige-bronze",
};

/** Catalogue des modèles : un modèle est une mise en page (recette), jamais une simple couleur.
 *  Pour chaque angle : la recette conseillée d'abord, puis les autres. */
export const TEMPLATES: Template[] = (Object.keys(ANGLE_RECIPE) as Angle[]).flatMap((angle) =>
  [...RECIPE_LIST]
    .sort((x, y) => Number(y.key === ANGLE_RECIPE[angle]) - Number(x.key === ANGLE_RECIPE[angle]))
    .map((r) => ({ id: `${angle}-${r.key}`, name: r.name, angle, themeId: ANGLE_PALETTE[angle], style: r.style ?? "classique", sections: r.sections, author: "maketia" })),
);

/** Nombre de mises en page différentes (recettes). */
export const RECIPE_COUNT = RECIPE_LIST.length;

export function themeById(id: string): Theme {
  return THEMES.find((t) => t.id === id) ?? THEMES[4];
}

export function templateById(id: string): Template | undefined {
  return TEMPLATES.find((t) => t.id === id);
}

/** Modèle conseillé pour un angle (sa recette et sa couleur de départ). `salt` est gardé pour compatibilité. */
export function pickTemplate(angle: Angle, _salt = 0): Template {
  return TEMPLATES.find((t) => t.id === `${angle}-${ANGLE_RECIPE[angle]}`)!;
}

export function designFromTemplate(t: Template): PageDesign {
  return { v: 1, templateId: t.id, themeId: t.themeId, style: t.style, accent: null, sections: withExtraSections(t.sections.map((s) => ({ ...s }))) };
}

export function defaultDesign(angle: Angle): PageDesign {
  return designFromTemplate(pickTemplate(angle));
}

const SECTION_VARIANTS: Record<SectionType, string[]> = {
  hero: ["split", "center", "mirror", "band", "editorial", "letter", "bento", "cinema", "program"],
  problem: ["cards", "quote", "letter"],
  promise: ["banner", "quote"],
  beforeAfter: ["columns"],
  benefits: ["grid", "list", "numbers", "rules", "letter", "bento"],
  contents: ["steps", "timeline", "cards", "toc", "letter", "bento", "syllabus"],
  objections: ["cards"],
  bonus: ["card"],
  guarantee: ["seal"],
  price: ["box", "split", "band", "ticket", "letter", "bento"],
  faq: ["accordion", "columns", "rules", "ps"],
  facts: ["strip"],
  how: ["line"],
  pay: ["strip"],
  ctaband: ["photo"],
  fit: ["columns", "list"],
  creator: ["card", "letter"],
  sample: ["card", "band"],
  reviews: ["list", "grid"],
};

export const SECTION_LABELS: Record<SectionType, string> = {
  hero: "Haut de page",
  problem: "Tu te reconnais ?",
  promise: "Promesse",
  beforeAfter: "Avant / après",
  benefits: "Ce que tu y gagnes",
  contents: "Présentation et contenu",
  objections: "Objections",
  bonus: "Bonus",
  guarantee: "Garantie",
  price: "Prix et paiement",
  faq: "Questions",
  facts: "Engagements",
  how: "Comment ça marche",
  pay: "Moyens de paiement",
  ctaband: "Rappel d’achat",
  fit: "Pour qui, pas pour qui",
  creator: "Qui a créé ce produit",
  sample: "Extrait gratuit",
  reviews: "Avis d'acheteurs vérifiés",
};

const HEX = /^#[0-9a-fA-F]{6}$/;

/** Vérifie et nettoie un design reçu (éditeur, MCP, modèle importé) : tout ce qui n'est pas reconnu est remplacé. */
export function parseDesign(input: unknown, fallbackAngle: Angle = "pain"): PageDesign {
  const d = (input ?? {}) as Partial<PageDesign>;
  const base = defaultDesign(fallbackAngle);
  const themeId = typeof d.themeId === "string" && THEMES.some((t) => t.id === d.themeId) ? d.themeId : base.themeId;
  const templateId = typeof d.templateId === "string" && d.templateId.length <= 80 ? d.templateId : base.templateId;
  const accent = typeof d.accent === "string" && HEX.test(d.accent) ? d.accent : null;
  const style: PageStyle = (STYLES as readonly string[]).includes(d.style as string) ? (d.style as PageStyle) : templateById(templateId)?.style ?? "classique";
  const heroImage = imageUrl(d.heroImage);
  const aboutImage = imageUrl(d.aboutImage);
  const faqImage = imageUrl(d.faqImage);
  const creatorImage = imageUrl(d.creatorImage);
  const length = (LENGTHS as readonly string[]).includes(d.length as string) ? (d.length as PageLength) : undefined;
  const seen = new Set<SectionType>();
  const sections: SectionSpec[] = [];
  for (const s of Array.isArray(d.sections) ? d.sections.slice(0, 20) : []) {
    const type = s?.type as SectionType;
    if (!type || !(type in SECTION_VARIANTS) || seen.has(type)) continue;
    seen.add(type);
    const variant = SECTION_VARIANTS[type].includes(s.variant) ? s.variant : SECTION_VARIANTS[type][0];
    sections.push({ type, variant, hidden: !!s.hidden });
  }
  if (!seen.has("price")) sections.push({ type: "price", variant: "box" });
  return {
    v: 1, templateId, themeId, style, accent, heroImage, aboutImage, faqImage, creatorImage,
    ...(length ? { length } : {}),
    sections: sections.length > 1 ? withExtraSections(sections) : base.sections,
  };
}

/** Adresse d'image acceptée : https, ou image envoyée sur Maketia (servie par /api/images). */
export const PAGE_IMAGE_PATH = /^produits\/[\w-]+\/[\w-]+\/images\/[\w.\-]+\.(jpe?g|png|webp|gif|avif)$/i;
export function imageUrl(v: unknown): string | null {
  if (typeof v !== "string") return null;
  if (/^https:\/\/[^\s"'<>()]{4,500}$/.test(v)) return v;
  const m = v.match(/^\/api\/images\?p=([^\s"'<>()&]{5,300})$/);
  if (m && PAGE_IMAGE_PATH.test(decodeURIComponent(m[1]))) return v;
  return null;
}

export function sectionVariants(type: SectionType): string[] {
  return SECTION_VARIANTS[type];
}

/** Variables CSS du thème, avec la couleur choisie par le créateur si elle existe. */
export function themeVars(design: PageDesign): Record<string, string> {
  const base = themeById(design.themeId);
  // Style « Cinéma » : fond presque noir et texte ivoire, quelle que soit la couleur choisie ; la couleur
  // est éclaircie pour rester lisible et calme sur le fond sombre.
  const t: Theme =
    design.style === "cinema"
      ? { ...base, dark: true, bg: "#0c0d10", surface: "#15171b", text: "#f3f1ec", muted: "#a9a69e", border: "#2a2d33",
          accent: mix(design.accent ?? base.accent, "#ffffff", 0.55), accentText: "#0c0d10" }
      : base;
  const accent = design.style === "cinema" ? t.accent : design.accent ?? t.accent;
  const fonts = { sans: "var(--font-main), system-ui, sans-serif", serif: "var(--font-serif), Georgia, serif", impact: "var(--font-impact), Impact, sans-serif" };
  return {
    "--pg-bg": t.bg,
    "--pg-surface": t.surface,
    "--pg-text": t.text,
    "--pg-muted": t.muted,
    "--pg-border": t.border,
    "--pg-accent": accent,
    "--pg-accent-text": bestText(accent, design.accent ? contrastText(accent) : t.accentText),
    // Couleur principale assez foncée (ou claire) pour du texte lisible sur le fond.
    "--pg-ink": inkOn(accent, t.bg, t.text),
    "--pg-radius": `${t.radius}px`,
    "--pg-head": fonts[t.headFont],
    "--pg-head-transform": t.headUpper ? "uppercase" : "none",
    "--pg-head-weight": t.headFont === "impact" ? "400" : "700",
  };
}

/** Blanc ou noir selon la couleur de fond, pour garder le texte lisible. */
export function contrastText(hex: string): string {
  const n = Number.parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return lum > 0.6 ? "#111111" : "#ffffff";
}

function channels(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function luminance(hex: string): number {
  return channels(hex)
    .map((v) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    })
    .reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
}

/** Rapport de contraste WCAG entre deux couleurs (1 à 21). */
export function contrastRatio(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

function mix(a: string, b: string, t: number): string {
  const [ca, cb] = [channels(a), channels(b)];
  return "#" + ca.map((v, i) => Math.round(v + (cb[i] - v) * t).toString(16).padStart(2, "0")).join("");
}

/** Garde le texte proposé s'il est lisible sur la couleur, sinon prend blanc ou noir, le plus lisible. */
export function bestText(bg: string, preferred: string): string {
  if (contrastRatio(preferred, bg) >= 4.5) return preferred;
  return contrastRatio("#ffffff", bg) >= contrastRatio("#111111", bg) ? "#ffffff" : "#111111";
}

/** Rapproche la couleur principale de la couleur du texte jusqu'à un contraste de 4,5 sur le fond. */
export function inkOn(accent: string, bg: string, text: string): string {
  for (let t = 0; t <= 1; t += 0.1) {
    const c = mix(accent, text, t);
    if (contrastRatio(c, bg) >= 4.5) return c;
  }
  return text;
}
