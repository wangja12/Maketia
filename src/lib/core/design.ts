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
  | "ctaband";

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

export interface Template {
  id: string;
  name: string;
  angle: Angle;
  themeId: string;
  sections: SectionSpec[];
  /** Auteur : « maketia » pour les modèles fournis ; un identifiant de créateur pour la place de marché. */
  author: string;
}

/** Ce qui est enregistré avec chaque variante de page. */
export interface PageDesign {
  v: 1;
  templateId: string;
  themeId: string;
  /** Couleur principale choisie par le créateur, à la place de celle du thème. */
  accent?: string | null;
  /** Image du haut de page (adresse https), facultative. */
  heroImage?: string | null;
  sections: SectionSpec[];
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
  { id: "solaire", name: "Solaire", mood: "chaleur d'ici", dark: false, bg: "#fffaf3", surface: "#ffffff", text: "#2b1608", muted: "#6e5240", border: "#efe0cf", accent: "#b4410e", accentText: "#ffffff", headFont: "serif", headUpper: false, radius: 6, pattern: "none", accentWords: "serif" },
];

/** Recettes de sections par angle. Pages de produit courtes :
 *  A : héros sur deux colonnes, puis le bloc « pourquoi » de l'angle, le contenu, l'offre, les questions
 *      (sur grand écran seulement : un deuxième argument, la promesse, la garantie, un dernier appel).
 *  B : la plus courte, héros centré, prix sur fond sombre.
 *  Sur téléphone, seul le premier bloc « pourquoi » s'affiche (voir PageRenderer). */
const H = (variant: string): SectionSpec => ({ type: "hero", variant });
const S = (type: SectionType, variant: string): SectionSpec => ({ type, variant });
const TAIL_A = [S("price", "box"), S("guarantee", "seal"), S("faq", "accordion"), S("ctaband", "photo")];
const TAIL_B = [S("price", "dark"), S("faq", "accordion")];
const RECIPES: Record<Angle, SectionSpec[][]> = {
  pain: [
    [H("split"), S("problem", "cards"), S("promise", "banner"), S("contents", "steps"), S("benefits", "grid"), ...TAIL_A],
    [H("bold"), S("problem", "cards"), S("contents", "steps"), ...TAIL_B],
  ],
  gain: [
    [H("split"), S("benefits", "grid"), S("beforeAfter", "columns"), S("contents", "steps"), ...TAIL_A],
    [H("bold"), S("benefits", "grid"), S("contents", "steps"), ...TAIL_B],
  ],
  demo: [
    [H("split"), S("contents", "steps"), S("benefits", "grid"), S("promise", "quote"), ...TAIL_A],
    [H("bold"), S("contents", "steps"), S("benefits", "grid"), ...TAIL_B],
  ],
  proof: [
    [H("split"), S("benefits", "grid"), S("promise", "quote"), S("contents", "steps"), ...TAIL_A],
    [H("bold"), S("benefits", "grid"), S("contents", "steps"), ...TAIL_B],
  ],
  objection: [
    [H("split"), S("objections", "cards"), S("contents", "steps"), S("benefits", "grid"), ...TAIL_A],
    [H("bold"), S("objections", "cards"), S("contents", "steps"), ...TAIL_B],
  ],
  local: [
    [H("split"), S("problem", "cards"), S("beforeAfter", "columns"), S("contents", "steps"), ...TAIL_A],
    [H("bold"), S("benefits", "grid"), S("contents", "steps"), ...TAIL_B],
  ],
};

/** Thèmes conseillés par angle (l'ordre compte : le premier est le choix par défaut). */
const ANGLE_THEMES: Record<Angle, string[]> = {
  pain: ["minuit", "nuit", "studio"],
  gain: ["aurore", "aube", "lavande"],
  demo: ["studio", "encre", "atelier"],
  proof: ["ardoise", "foret", "marine"],
  objection: ["papier", "corail", "menthe"],
  local: ["orangine", "wax", "sable"],
};

const RECIPE_NAMES = ["A", "B"];

/** Catalogue des modèles fournis par Maketia : chaque angle × ses thèmes × ses recettes. */
export const TEMPLATES: Template[] = (Object.keys(RECIPES) as Angle[]).flatMap((angle) =>
  ANGLE_THEMES[angle].flatMap((themeId) =>
    // Le premier thème de chaque angle et la recette A (page complète) donnent le modèle par défaut.
    RECIPE_NAMES.map((_, i) => ({
      sections: RECIPES[angle][i],
      i,
    })).map(({ sections, i }) => ({
      id: `${angle}-${themeId}-${RECIPE_NAMES[i].toLowerCase()}`,
      name: `${themeById(themeId).name} · ${RECIPE_NAMES[i]}`,
      angle,
      themeId,
      sections,
      author: "maketia",
    })),
  ),
);

export function themeById(id: string): Theme {
  return THEMES.find((t) => t.id === id) ?? THEMES[4];
}

export function templateById(id: string): Template | undefined {
  return TEMPLATES.find((t) => t.id === id);
}

/** Choisit un modèle pour un angle ; `salt` fait varier le choix entre plusieurs générations. */
export function pickTemplate(angle: Angle, salt = 0): Template {
  const list = TEMPLATES.filter((t) => t.angle === angle);
  return list[Math.abs(salt) % list.length];
}

export function designFromTemplate(t: Template): PageDesign {
  return { v: 1, templateId: t.id, themeId: t.themeId, accent: null, sections: t.sections.map((s) => ({ ...s })) };
}

export function defaultDesign(angle: Angle): PageDesign {
  return designFromTemplate(pickTemplate(angle));
}

const SECTION_VARIANTS: Record<SectionType, string[]> = {
  hero: ["split", "bold"],
  problem: ["cards"],
  promise: ["banner", "quote"],
  beforeAfter: ["columns"],
  benefits: ["grid"],
  contents: ["steps"],
  objections: ["cards"],
  bonus: ["card"],
  guarantee: ["seal"],
  price: ["box", "dark"],
  faq: ["accordion"],
  facts: ["strip"],
  how: ["line"],
  pay: ["strip"],
  ctaband: ["photo"],
};

export const SECTION_LABELS: Record<SectionType, string> = {
  hero: "Haut de page",
  problem: "Douleurs",
  promise: "Promesse",
  beforeAfter: "Avant / après",
  benefits: "Bénéfices",
  contents: "Contenu",
  objections: "Objections",
  bonus: "Bonus",
  guarantee: "Garantie",
  price: "Prix et paiement",
  faq: "Questions",
  facts: "Chiffres clés",
  how: "Comment ça marche",
  pay: "Moyens de paiement",
  ctaband: "Dernier appel",
};

const HEX = /^#[0-9a-fA-F]{6}$/;

/** Vérifie et nettoie un design reçu (éditeur, MCP, modèle importé) : tout ce qui n'est pas reconnu est remplacé. */
export function parseDesign(input: unknown, fallbackAngle: Angle = "pain"): PageDesign {
  const d = (input ?? {}) as Partial<PageDesign>;
  const base = defaultDesign(fallbackAngle);
  const themeId = typeof d.themeId === "string" && THEMES.some((t) => t.id === d.themeId) ? d.themeId : base.themeId;
  const templateId = typeof d.templateId === "string" && d.templateId.length <= 80 ? d.templateId : base.templateId;
  const accent = typeof d.accent === "string" && HEX.test(d.accent) ? d.accent : null;
  const heroImage = typeof d.heroImage === "string" && /^https:\/\/[^\s"'<>()]{4,500}$/.test(d.heroImage) ? d.heroImage : null;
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
  return { v: 1, templateId, themeId, accent, heroImage, sections: sections.length > 1 ? sections : base.sections };
}

export function sectionVariants(type: SectionType): string[] {
  return SECTION_VARIANTS[type];
}

/** Variables CSS du thème, avec la couleur choisie par le créateur si elle existe. */
export function themeVars(design: PageDesign): Record<string, string> {
  const t = themeById(design.themeId);
  const accent = design.accent ?? t.accent;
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
