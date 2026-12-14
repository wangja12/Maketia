// Produits faits sur commande : ce que l'acheteur donne au paiement (prénom, fichier) et ce que Maketia crée ensuite
// avec la clé IA du créateur. Ce fichier ne contient que des règles pures, testées sans réseau.

/** Champ « prénom » demandé au paiement et écrit dans les PDF du produit. */
export interface Personalization {
  label: string;
}

export type CreationKind = "visit_video" | "images";

/** Création automatique après paiement (méthode Kazio : plan → images réalistes → plans filmés → montage). */
export interface CreationSettings {
  kind: CreationKind;
  /** Ce que l'acheteur doit joindre, dit avec les mots du créateur (« Le plan de ta maison »). */
  inputLabel: string;
  /** Consigne du créateur ajoutée à chaque demande (style, ambiance…). */
  instruction: string;
}

export const CREATION_KINDS: Record<CreationKind, { label: string; hint: string }> = {
  visit_video: {
    label: "Visite vidéo depuis un plan",
    hint: "L'acheteur joint le plan de sa maison (PDF ou image). Maketia crée 6 images réalistes, les filme et monte une visite d'environ 48 secondes.",
  },
  images: {
    label: "Images réalistes depuis un plan",
    hint: "L'acheteur joint son plan. Maketia crée 6 images réalistes (façade, entrée, séjour, cuisine, chambre, extérieur), sans vidéo.",
  },
};

/** Types de fichiers acceptés pour le plan de l'acheteur. */
export const INPUT_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};
export const INPUT_ACCEPT = ".pdf,.jpg,.jpeg,.png,.webp";
/** Limite d'envoi d'une fonction Vercel (4,5 Mo) : on garde une marge. */
export const INPUT_MAX_BYTES = 4 * 1024 * 1024;

const NAME_CHARS = /^[\p{L}][\p{L}\p{M} '’-]*$/u;

/** Prénom propre (lettres, espaces, tiret, apostrophe ; 40 caractères au plus), sinon null. */
export function cleanPersonalName(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const v = raw.normalize("NFC").replace(/\s+/g, " ").trim();
  if (!v || v.length > 40 || !NAME_CHARS.test(v)) return null;
  return v;
}

function text(v: unknown, max: number): string {
  return typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max) : "";
}

export function parsePersonalization(raw: unknown): Personalization | null {
  if (!raw || typeof raw !== "object") return null;
  const label = text((raw as Record<string, unknown>).label, 60);
  return label ? { label } : null;
}

export function parseCreation(raw: unknown): CreationSettings | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const kind = r.kind === "images" || r.kind === "visit_video" ? r.kind : null;
  if (!kind) return null;
  return {
    kind,
    inputLabel: text(r.inputLabel, 80) || "Le plan de ta maison (PDF ou image)",
    instruction: text(r.instruction, 600),
  };
}

/** Type du fichier envoyé par l'acheteur, d'après son nom et ses premiers octets ; null s'il est refusé. */
export function inputMime(name: string, head: Uint8Array): string | null {
  const ext = name.toLowerCase().split(".").pop() ?? "";
  const mime = INPUT_TYPES[ext];
  if (!mime) return null;
  const starts = (...b: number[]) => b.every((x, i) => head[i] === x);
  const ok =
    mime === "application/pdf" ? starts(0x25, 0x50, 0x44, 0x46) :
    mime === "image/png" ? starts(0x89, 0x50, 0x4e, 0x47) :
    mime === "image/jpeg" ? starts(0xff, 0xd8, 0xff) :
    starts(0x52, 0x49, 0x46, 0x46) && head[8] === 0x57 && head[9] === 0x45 && head[10] === 0x42 && head[11] === 0x50;
  return ok ? mime : null;
}

// --- Plan de tournage -------------------------------------------------------------------------------------------

export interface ShotPlan {
  style: string;
  views: { label: string; prompt: string; motion: string; seconds: number }[];
}

/** Durée d'un plan filmé : entre 3 et 10 secondes, comme dans Kazio. */
export function clampSeconds(s: unknown): number {
  const n = typeof s === "number" && Number.isFinite(s) ? Math.round(s) : 8;
  return Math.min(10, Math.max(3, n));
}

/** Nombre de vues (images puis plans filmés) et durée minimale de la visite montée. */
export const VIEW_COUNT = 6;
export const MIN_TOTAL_SECONDS = 45;

/** Allonge les plans (10 s au plus chacun) jusqu'à atteindre la durée minimale de la visite. */
export function stretchToMinimum(seconds: number[], min = MIN_TOTAL_SECONDS): number[] {
  const out = [...seconds];
  let total = out.reduce((a, b) => a + b, 0);
  for (let i = 0; total < min && out.some((s) => s < 10); i = (i + 1) % out.length) {
    if (out[i] < 10) {
      out[i]++;
      total++;
    }
  }
  return out;
}

/** Nettoie la réponse du modèle : 6 vues au plus, textes bornés, au moins 45 secondes au total. */
export function cleanShotPlan(raw: unknown): ShotPlan | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const views = Array.isArray(r.views) ? r.views : [];
  const out = views
    .map((v) => (v && typeof v === "object" ? (v as Record<string, unknown>) : {}))
    .map((v) => ({
      label: text(v.label, 40) || "Vue",
      prompt: text(v.prompt, 1200),
      motion: text(v.motion, 600),
      seconds: clampSeconds(v.seconds),
    }))
    .filter((v) => v.prompt)
    .slice(0, VIEW_COUNT);
  // Moins de 5 vues ne peut pas donner 45 secondes (10 s au plus par plan) : on redemande.
  if (out.length < 5) return null;
  const secs = stretchToMinimum(out.map((v) => v.seconds));
  return { style: text(r.style, 1500), views: out.map((v, i) => ({ ...v, seconds: secs[i] })) };
}

export const PLANNER_PROMPT = `You are an architectural visualizer and film director. You receive a 2D plan of a house (PDF or image)
and you prepare a short, realistic walkthrough of THIS building exactly as drawn.
Rules:
- Nothing that is not on the plan: same footprint, levels, roof, window and door positions, room proportions.
- style: one precise paragraph (materials, colors, glazing, roof, landscaping, light) shared by every image so they match.
- views: exactly 6, in walkthrough order: arrival and exterior facade, entrance, main living space, kitchen or dining,
  a bedroom, then a closing exterior or garden wide shot (adapt to what the plan really contains, never invent rooms;
  if a room type is missing, use another real space of the plan).
  Each "prompt" describes an eye-level architectural photograph (24-35 mm lens, verticals straight): where the camera stands
  on the plan and what is visible. Furnished plausibly for the room's use. No people, no text, no watermark.
- For each view, "motion" is ONE slow, stable camera move (dolly, glide, orbit) that stays inside that space,
  and "seconds" is its length, 8 (the whole tour must last at least 45 seconds).
- "label" is a short French name for the view (2 to 4 words). Prompts in English.`;

export const PLAN_SCHEMA = {
  type: "object",
  properties: {
    style: { type: "string" },
    views: {
      type: "array",
      items: {
        type: "object",
        properties: {
          label: { type: "string" },
          prompt: { type: "string" },
          motion: { type: "string" },
          seconds: { type: "number" },
        },
        required: ["label", "prompt", "motion", "seconds"],
      },
    },
  },
  required: ["style", "views"],
} as const;

export function imagePrompt(plan: ShotPlan, view: ShotPlan["views"][number], withRef: boolean, instruction: string): string {
  return (
    "Photorealistic architectural photograph of a real, built house, shot like a high-end real-estate photo: full-frame camera, " +
    "24mm lens, true-to-life materials, physically correct light and shadows, subtle imperfections. NOT a cartoon, NOT CGI-looking.\n" +
    `Style bible (identical for every image): ${plan.style}\n` +
    "The attached 2D plan is the ground truth: follow it exactly. " +
    (withRef ? "The attached exterior image is the same building: keep the exact same materials, colors and style. " : "") +
    (instruction ? `\nCreator's direction: ${instruction}` : "") +
    `\nView: ${view.prompt}\nNo people, no text, no watermark.`
  );
}

export function clipPrompt(view: ShotPlan["views"][number], instruction: string): string {
  return (
    `${view.motion}\nPhotorealistic real-estate film: the exact same room, materials and light as the image. ` +
    "No people, no text overlays. Calm ambient sound only, no voice." +
    (instruction ? `\nCreator's direction: ${instruction}` : "")
  );
}

// --- Lecture des réponses de l'API « interactions » de Gemini -------------------------------------------------

/** Trouve le premier média du type voulu dans une réponse, quelle que soit sa forme (SDK ou REST). */
export function findMedia(raw: unknown, kind: "image" | "video"): { data?: string; uri?: string; mime?: string } | null {
  const direct = raw && typeof raw === "object" ? (raw as Record<string, unknown>)[`output_${kind}`] : null;
  const seen = new Set<unknown>();
  const visit = (node: unknown, depth: number): { data?: string; uri?: string; mime?: string } | null => {
    if (!node || typeof node !== "object" || depth > 8 || seen.has(node)) return null;
    seen.add(node);
    if (Array.isArray(node)) {
      for (const n of node) {
        const f = visit(n, depth + 1);
        if (f) return f;
      }
      return null;
    }
    const o = node as Record<string, unknown>;
    const mime = typeof o.mime_type === "string" ? o.mime_type : typeof o.mimeType === "string" ? o.mimeType : undefined;
    const typed = o.type === kind || (mime ? mime.startsWith(`${kind}/`) : false);
    const data = typeof o.data === "string" && o.data.length > 100 ? o.data : undefined;
    const uri = typeof o.uri === "string" && /^https:\/\//.test(o.uri) ? o.uri : undefined;
    if (typed && (data || uri)) return { data, uri, mime };
    for (const v of Object.values(o)) {
      const f = visit(v, depth + 1);
      if (f) return f;
    }
    return null;
  };
  if (direct && typeof direct === "object") {
    const d = direct as Record<string, unknown>;
    if (typeof d.data === "string" && d.data.length > 100) return { data: d.data, mime: typeof d.mime_type === "string" ? d.mime_type : undefined };
  }
  return visit(direct, 0) ?? visit(raw, 0);
}

export type JobState = "running" | "done" | "failed";

/** État d'une interaction en arrière-plan. */
export function interactionState(raw: unknown): JobState {
  const s = raw && typeof raw === "object" ? String((raw as Record<string, unknown>).status ?? "") : "";
  if (["in_progress", "queued", "requires_continuation", "running", "pending", ""].includes(s)) return "running";
  return s === "completed" ? "done" : "failed";
}

/** Message clair pour le créateur à partir d'une erreur de l'API Gemini (repris de Kazio). */
export function explainGeminiError(status: number, body: string): string {
  const b = body.toLowerCase();
  if (status === 400 && b.includes("api key")) return "La clé Gemini a été refusée. Vérifie-la dans les réglages du produit.";
  if (status === 401 || status === 403) return "La clé Gemini a été refusée ou n'a pas accès à ce modèle.";
  if (b.includes("billing") || b.includes("paid tier") || b.includes("free tier")) return "Ce modèle demande un compte Gemini payant (facturation activée dans Google AI Studio).";
  if (status === 429 || b.includes("quota") || b.includes("exhausted")) return "Le quota ou le crédit de la clé Gemini est épuisé.";
  if (b.includes("safety") || b.includes("blocked")) return "Google a refusé de créer ce contenu (filtre de sécurité).";
  if (status >= 500) return "Le service de Google ne répond pas pour le moment.";
  return `Erreur du service Gemini (${status}).`;
}

/** Après 3 échecs, la commande passe au créateur, qui livre à la main. */
export const MAX_ATTEMPTS = 3;
