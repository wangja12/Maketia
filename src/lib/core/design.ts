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
  { id: "nuit", name: "Nuit d'urgence", mood: "tension", dark: true, bg: "#0e0f13", surface: "#181a21", text: "#f4f4f6", muted: "#a3a6b3", border: "#2a2d37", accent: "#e02a1e", accentText: "#ffffff", headFont: "impact", headUpper: true, radius: 6, pattern: "glow" },
  { id: "braise", name: "Braise", mood: "colère froide", dark: true, bg: "#1a0f0a", surface: "#26170f", text: "#fff6ee", muted: "#c9a991", border: "#3b2618", accent: "#ff7a1a", accentText: "#1a0f0a", headFont: "sans", headUpper: false, radius: 10, pattern: "stripes" },
  { id: "aube", name: "Aube dorée", mood: "ambition", dark: false, bg: "#fffaf0", surface: "#ffffff", text: "#2b1d0e", muted: "#7a6750", border: "#f1e4cc", accent: "#e8a317", accentText: "#2b1d0e", headFont: "serif", headUpper: false, radius: 18, pattern: "glow", accentWords: "serif" },
  { id: "ciel", name: "Grand ciel", mood: "élan", dark: false, bg: "#f2f7ff", surface: "#ffffff", text: "#0d1b3d", muted: "#5a6785", border: "#dbe6fa", accent: "#2a62f0", accentText: "#ffffff", headFont: "sans", headUpper: false, radius: 22, pattern: "dots", accentWords: "serif", pill: true },
  { id: "studio", name: "Studio blanc", mood: "clarté", dark: false, bg: "#ffffff", surface: "#f5f5f4", text: "#111111", muted: "#62625f", border: "#e7e5e4", accent: "#111111", accentText: "#ffffff", headFont: "sans", headUpper: false, radius: 12, pattern: "grid", accentWords: "serif", pill: true },
  { id: "atelier", name: "Atelier indigo", mood: "curiosité", dark: false, bg: "#f6f5ff", surface: "#ffffff", text: "#1e1b4b", muted: "#6366a0", border: "#e0ddfb", accent: "#5b4bff", accentText: "#ffffff", headFont: "sans", headUpper: false, radius: 16, pattern: "grid", accentWords: "marker" },
  { id: "papier", name: "Papier crème", mood: "sérieux", dark: false, bg: "#fbf8f1", surface: "#ffffff", text: "#24211c", muted: "#6f685c", border: "#ebe4d6", accent: "#7a1f1f", accentText: "#ffffff", headFont: "serif", headUpper: false, radius: 4, pattern: "none" },
  { id: "marine", name: "Marine et or", mood: "confiance", dark: true, bg: "#0b1a2e", surface: "#12263f", text: "#f2f5fa", muted: "#9fb0c8", border: "#1f3a5c", accent: "#d4af37", accentText: "#0b1a2e", headFont: "serif", headUpper: false, radius: 8, pattern: "none" },
  { id: "menthe", name: "Menthe", mood: "apaisement", dark: false, bg: "#f1fbf6", surface: "#ffffff", text: "#0f2e22", muted: "#4f6f62", border: "#d4efe2", accent: "#0a7d53", accentText: "#ffffff", headFont: "sans", headUpper: false, radius: 20, pattern: "dots", accentWords: "serif", pill: true },
  { id: "coton", name: "Coton", mood: "douceur", dark: false, bg: "#fff6f8", surface: "#ffffff", text: "#3a1d2a", muted: "#80606d", border: "#f6dde5", accent: "#c8326f", accentText: "#ffffff", headFont: "serif", headUpper: false, radius: 24, pattern: "glow", accentWords: "serif", pill: true },
  { id: "wax", name: "Wax", mood: "fierté d'ici", dark: false, bg: "#fff8ec", surface: "#ffffff", text: "#2a1606", muted: "#7a5a3a", border: "#f0dcbc", accent: "#d0441c", accentText: "#ffffff", headFont: "impact", headUpper: true, radius: 10, pattern: "wax", accentWords: "marker" },
  { id: "savane", name: "Savane", mood: "chaleur", dark: true, bg: "#2b1a0e", surface: "#3a2414", text: "#fff3e3", muted: "#d4b48c", border: "#4d321d", accent: "#f2b134", accentText: "#2b1a0e", headFont: "sans", headUpper: false, radius: 14, pattern: "stripes" },
  // Thèmes « élégants » : grands titres qui finissent en italique à empattement, boutons pilule, fonds travaillés.
  { id: "minuit", name: "Minuit", mood: "tension maîtrisée", dark: true, bg: "#0b0b12", surface: "#15151f", text: "#f6f5fa", muted: "#a9a8b8", border: "#262636", accent: "#ff5a36", accentText: "#14070a", headFont: "sans", headUpper: false, radius: 18, pattern: "spot", accentWords: "serif", pill: true },
  { id: "aurore", name: "Aurore", mood: "élan léger", dark: false, bg: "#f4f8ff", surface: "#ffffff", text: "#0c1a33", muted: "#4f5d78", border: "#dce6f7", accent: "#1f5bd8", accentText: "#ffffff", headFont: "sans", headUpper: false, radius: 22, pattern: "sky", accentWords: "serif", pill: true },
  { id: "sable", name: "Sable", mood: "calme éditorial", dark: false, bg: "#f5efe6", surface: "#fffcf7", text: "#2a2119", muted: "#6c5d4d", border: "#e6dccd", accent: "#7c4a2d", accentText: "#ffffff", headFont: "serif", headUpper: false, radius: 6, pattern: "none", accentWords: "serif", pill: true },
  { id: "ardoise", name: "Ardoise", mood: "autorité tranquille", dark: false, bg: "#f6f6f3", surface: "#ffffff", text: "#141414", muted: "#5c5c57", border: "#e4e4de", accent: "#2f6b4f", accentText: "#ffffff", headFont: "serif", headUpper: false, radius: 10, pattern: "none", accentWords: "serif", pill: false },
  { id: "lilas", name: "Lilas", mood: "rassurant et vivant", dark: false, bg: "#f8f5ff", surface: "#ffffff", text: "#1f1640", muted: "#5d5480", border: "#e7e0fb", accent: "#6d3df5", accentText: "#ffffff", headFont: "sans", headUpper: false, radius: 24, pattern: "glow", accentWords: "marker", pill: true },
  // Thèmes « studio photo » (déc. 2026) : photo du créateur, badges de faits réels, prix sur panneau sombre.
  // Inspirés de pages de vente vues sur Pinterest (liste dans docs/sources-design.md), refaits à la main.
  { id: "citron", name: "Citron", mood: "énergie franche", dark: false, bg: "#f6f7ec", surface: "#ffffff", text: "#121410", muted: "#585c4c", border: "#e2e5cf", accent: "#c4f03c", accentText: "#121410", headFont: "impact", headUpper: true, radius: 20, pattern: "paper", accentWords: "none", pill: true },
  { id: "lavande", name: "Lavande", mood: "envie d'avancer", dark: false, bg: "#f7f2ff", surface: "#ffffff", text: "#1d1640", muted: "#5f5784", border: "#ebe3fb", accent: "#7b4dff", accentText: "#ffffff", headFont: "sans", headUpper: false, radius: 22, pattern: "blob", accentWords: "color", pill: true, cards: true },
  { id: "encre", name: "Encre et soleil", mood: "curiosité vive", dark: true, bg: "#14113a", surface: "#1e1a50", text: "#f6f4ff", muted: "#b9b4e0", border: "#2e2970", accent: "#ffd60a", accentText: "#14113a", headFont: "sans", headUpper: false, radius: 20, pattern: "blob", accentWords: "color", pill: true },
  { id: "foret", name: "Forêt", mood: "confiance calme", dark: false, bg: "#eff6f1", surface: "#ffffff", text: "#0f2a1c", muted: "#4b6858", border: "#d5e7da", accent: "#0f7a45", accentText: "#ffffff", headFont: "sans", headUpper: false, radius: 18, pattern: "blob", accentWords: "color", pill: true, cards: true },
  { id: "corail", name: "Corail", mood: "franchise rassurante", dark: false, bg: "#fff5f0", surface: "#ffffff", text: "#2a120c", muted: "#744f44", border: "#f5ddd2", accent: "#ff5b3a", accentText: "#1b0805", headFont: "impact", headUpper: true, radius: 20, pattern: "paper", accentWords: "none", pill: true },
  { id: "orangine", name: "Orangine", mood: "chaleur d'ici", dark: false, bg: "#fff8f0", surface: "#ffffff", text: "#23140a", muted: "#6c5444", border: "#f3e1cd", accent: "#ff7a1a", accentText: "#1f0d02", headFont: "sans", headUpper: false, radius: 22, pattern: "blob", accentWords: "color", pill: true, cards: true },
  { id: "solaire", name: "Solaire", mood: "chaleur d'ici", dark: false, bg: "#fff6ec", surface: "#ffffff", text: "#2b1608", muted: "#6e5240", border: "#f3dfc9", accent: "#e2620b", accentText: "#1f0d02", headFont: "sans", headUpper: false, radius: 20, pattern: "sunset", accentWords: "serif", pill: true },
];

/** Recettes de sections par angle : quatre mises en page différentes pour chacun. */
const RECIPES: Record<Angle, SectionSpec[][]> = {
  pain: [
    [{ type: "hero", variant: "bold" }, { type: "problem", variant: "cards" }, { type: "promise", variant: "banner" }, { type: "benefits", variant: "checks" }, { type: "contents", variant: "list" }, { type: "bonus", variant: "card" }, { type: "guarantee", variant: "seal" }, { type: "price", variant: "box" }, { type: "faq", variant: "accordion" }],
    [{ type: "hero", variant: "question" }, { type: "problem", variant: "list" }, { type: "beforeAfter", variant: "columns" }, { type: "benefits", variant: "grid" }, { type: "price", variant: "box" }, { type: "guarantee", variant: "seal" }, { type: "faq", variant: "accordion" }],
    [{ type: "hero", variant: "spotlight" }, { type: "facts", variant: "strip" }, { type: "problem", variant: "cards" }, { type: "benefits", variant: "grid" }, { type: "contents", variant: "steps" }, { type: "guarantee", variant: "seal" }, { type: "price", variant: "box" }, { type: "faq", variant: "accordion" }],
    [{ type: "hero", variant: "stage" }, { type: "pay", variant: "strip" }, { type: "problem", variant: "cards" }, { type: "benefits", variant: "grid" }, { type: "how", variant: "line" }, { type: "contents", variant: "steps" }, { type: "guarantee", variant: "seal" }, { type: "price", variant: "dark" }, { type: "faq", variant: "accordion" }, { type: "ctaband", variant: "photo" }]
  ],
  gain: [
    [{ type: "hero", variant: "split" }, { type: "beforeAfter", variant: "columns" }, { type: "benefits", variant: "grid" }, { type: "contents", variant: "steps" }, { type: "bonus", variant: "card" }, { type: "price", variant: "box" }, { type: "faq", variant: "accordion" }],
    [{ type: "hero", variant: "editorial" }, { type: "promise", variant: "quote" }, { type: "benefits", variant: "checks" }, { type: "contents", variant: "list" }, { type: "price", variant: "box" }, { type: "guarantee", variant: "seal" }, { type: "faq", variant: "accordion" }],
    [{ type: "hero", variant: "sky" }, { type: "facts", variant: "bento" }, { type: "beforeAfter", variant: "columns" }, { type: "benefits", variant: "grid" }, { type: "contents", variant: "steps" }, { type: "bonus", variant: "card" }, { type: "price", variant: "box" }, { type: "faq", variant: "accordion" }],
    [{ type: "hero", variant: "portrait" }, { type: "pay", variant: "strip" }, { type: "beforeAfter", variant: "columns" }, { type: "benefits", variant: "grid" }, { type: "how", variant: "line" }, { type: "contents", variant: "steps" }, { type: "bonus", variant: "card" }, { type: "price", variant: "dark" }, { type: "faq", variant: "accordion" }, { type: "ctaband", variant: "photo" }]
  ],
  demo: [
    [{ type: "hero", variant: "mockup" }, { type: "contents", variant: "steps" }, { type: "benefits", variant: "grid" }, { type: "bonus", variant: "card" }, { type: "price", variant: "box" }, { type: "faq", variant: "accordion" }],
    [{ type: "hero", variant: "split" }, { type: "contents", variant: "list" }, { type: "benefits", variant: "checks" }, { type: "guarantee", variant: "seal" }, { type: "price", variant: "box" }, { type: "faq", variant: "accordion" }],
    [{ type: "hero", variant: "word" }, { type: "facts", variant: "bento" }, { type: "contents", variant: "steps" }, { type: "benefits", variant: "checks" }, { type: "bonus", variant: "card" }, { type: "price", variant: "box" }, { type: "faq", variant: "accordion" }],
    [{ type: "hero", variant: "portrait" }, { type: "pay", variant: "strip" }, { type: "contents", variant: "steps" }, { type: "how", variant: "line" }, { type: "benefits", variant: "checks" }, { type: "bonus", variant: "card" }, { type: "price", variant: "dark" }, { type: "faq", variant: "accordion" }, { type: "ctaband", variant: "photo" }]
  ],
  proof: [
    [{ type: "hero", variant: "editorial" }, { type: "promise", variant: "quote" }, { type: "contents", variant: "steps" }, { type: "benefits", variant: "checks" }, { type: "guarantee", variant: "big" }, { type: "price", variant: "box" }, { type: "faq", variant: "accordion" }],
    [{ type: "hero", variant: "mockup" }, { type: "benefits", variant: "grid" }, { type: "guarantee", variant: "big" }, { type: "contents", variant: "list" }, { type: "price", variant: "box" }, { type: "faq", variant: "accordion" }],
    [{ type: "hero", variant: "word" }, { type: "promise", variant: "quote" }, { type: "facts", variant: "strip" }, { type: "contents", variant: "list" }, { type: "guarantee", variant: "big" }, { type: "price", variant: "box" }, { type: "faq", variant: "accordion" }],
    [{ type: "hero", variant: "portrait" }, { type: "promise", variant: "quote" }, { type: "pay", variant: "strip" }, { type: "contents", variant: "list" }, { type: "guarantee", variant: "big" }, { type: "how", variant: "line" }, { type: "price", variant: "dark" }, { type: "faq", variant: "accordion" }, { type: "ctaband", variant: "photo" }]
  ],
  objection: [
    [{ type: "hero", variant: "question" }, { type: "objections", variant: "cards" }, { type: "guarantee", variant: "big" }, { type: "benefits", variant: "checks" }, { type: "price", variant: "box" }],
    [{ type: "hero", variant: "split" }, { type: "objections", variant: "cards" }, { type: "benefits", variant: "grid" }, { type: "guarantee", variant: "seal" }, { type: "price", variant: "box" }, { type: "faq", variant: "accordion" }],
    [{ type: "hero", variant: "spotlight" }, { type: "objections", variant: "cards" }, { type: "facts", variant: "strip" }, { type: "guarantee", variant: "big" }, { type: "price", variant: "box" }, { type: "faq", variant: "accordion" }],
    [{ type: "hero", variant: "stage" }, { type: "objections", variant: "cards" }, { type: "pay", variant: "strip" }, { type: "guarantee", variant: "big" }, { type: "how", variant: "line" }, { type: "price", variant: "dark" }, { type: "faq", variant: "accordion" }, { type: "ctaband", variant: "photo" }]
  ],
  local: [
    [{ type: "hero", variant: "banner" }, { type: "problem", variant: "list" }, { type: "benefits", variant: "checks" }, { type: "contents", variant: "list" }, { type: "bonus", variant: "card" }, { type: "price", variant: "box" }, { type: "faq", variant: "accordion" }],
    [{ type: "hero", variant: "bold" }, { type: "beforeAfter", variant: "columns" }, { type: "benefits", variant: "grid" }, { type: "price", variant: "box" }, { type: "guarantee", variant: "seal" }, { type: "faq", variant: "accordion" }],
    [{ type: "hero", variant: "sky" }, { type: "problem", variant: "list" }, { type: "facts", variant: "bento" }, { type: "benefits", variant: "checks" }, { type: "bonus", variant: "card" }, { type: "price", variant: "box" }, { type: "faq", variant: "accordion" }],
    [{ type: "hero", variant: "portrait" }, { type: "pay", variant: "strip" }, { type: "problem", variant: "list" }, { type: "benefits", variant: "checks" }, { type: "how", variant: "line" }, { type: "bonus", variant: "card" }, { type: "price", variant: "dark" }, { type: "faq", variant: "accordion" }, { type: "ctaband", variant: "photo" }]
  ],
};

/** Thèmes conseillés par angle (l'ordre compte : le premier est le choix par défaut). */
const ANGLE_THEMES: Record<Angle, string[]> = {
  pain: ["citron", "minuit", "nuit", "braise"],
  gain: ["lavande", "aurore", "aube", "ciel"],
  demo: ["encre", "sable", "studio", "atelier"],
  proof: ["foret", "ardoise", "marine", "papier"],
  objection: ["corail", "lilas", "menthe", "coton"],
  local: ["orangine", "solaire", "wax", "savane"],
};

const RECIPE_NAMES = ["A", "B", "C", "D"];

/** Catalogue des modèles fournis par Maketia : chaque angle × ses thèmes × ses recettes. */
export const TEMPLATES: Template[] = (Object.keys(RECIPES) as Angle[]).flatMap((angle) =>
  ANGLE_THEMES[angle].flatMap((themeId, ti) =>
    // Le premier thème de chaque angle (« studio photo ») met sa recette D en premier : c'est le choix par défaut.
    (ti === 0 ? [3, 2, 0, 1] : ti === 1 ? [2, 3, 0, 1] : [0, 1, 2, 3]).map((i) => ({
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
  hero: ["bold", "split", "mockup", "editorial", "question", "banner", "spotlight", "sky", "word", "portrait", "stage"],
  problem: ["cards", "list"],
  promise: ["banner", "quote"],
  beforeAfter: ["columns"],
  benefits: ["checks", "grid"],
  contents: ["list", "steps"],
  objections: ["cards"],
  bonus: ["card"],
  guarantee: ["seal", "big"],
  price: ["box", "dark"],
  faq: ["accordion"],
  facts: ["bento", "strip"],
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
