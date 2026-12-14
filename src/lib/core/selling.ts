// Outils de vente repris de Chariow, en version simple : prix promo daté, message après achat, questions au paiement,
// bannière, limite de ventes, nombre de ventes affiché, liens de campagne et messages automatiques.
// Règles pures, testées sans base ni réseau.

const DAY = 86_400_000;

function text(v: unknown, max: number): string {
  return typeof v === "string" ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim().slice(0, max) : "";
}

// --- Prix promo avec date de fin -------------------------------------------------------------------------------

export interface SaleFields {
  price_xof: number;
  sale_price_xof: number | null;
  sale_ends_at: Date | string | null;
  sale_renew_days: number | null;
}

export interface EffectivePrice {
  price: number;
  /** Prix barré (le prix normal) pendant la promo, sinon null. */
  compareAt: number | null;
  /** Fin de la promo en cours (ISO), sinon null. */
  endsAt: string | null;
}

/**
 * Prix à payer maintenant. Si la promo est finie et que le créateur a demandé un renouvellement automatique,
 * la date de fin avance d'autant de périodes que nécessaire (aucune tâche planifiée n'est utile).
 */
export function effectivePrice(p: SaleFields, now = new Date()): EffectivePrice {
  const none = { price: p.price_xof, compareAt: null, endsAt: null };
  if (p.sale_price_xof == null || p.sale_price_xof >= p.price_xof || p.sale_price_xof < 100) return none;
  if (!p.sale_ends_at) return { price: p.sale_price_xof, compareAt: p.price_xof, endsAt: null };
  let end = new Date(p.sale_ends_at).getTime();
  if (!Number.isFinite(end)) return none;
  const renew = p.sale_renew_days && p.sale_renew_days > 0 ? Math.min(90, p.sale_renew_days) : 0;
  if (end <= now.getTime()) {
    if (!renew) return none;
    const periods = Math.ceil((now.getTime() - end) / (renew * DAY));
    end += Math.max(1, periods) * renew * DAY;
    if (end <= now.getTime()) end += renew * DAY;
  }
  return { price: p.sale_price_xof, compareAt: p.price_xof, endsAt: new Date(end).toISOString() };
}

// --- Message après achat -----------------------------------------------------------------------------------------

export const MERGE_TAGS = ["{prenom}", "{produit}", "{email}", "{lien}"] as const;

/** Remplace les balises du créateur. Le résultat reste du texte brut (jamais du HTML). */
export function fillTags(template: string, v: { name?: string | null; product: string; email: string; link?: string }): string {
  const first = (v.name ?? "").trim().split(/\s+/)[0] ?? "";
  return template
    .replace(/\{prenom\}/gi, first)
    .replace(/\{produit\}/gi, v.product)
    .replace(/\{email\}/gi, v.email)
    .replace(/\{lien\}/gi, v.link ?? "")
    .replace(/ +([,.!?])/g, "$1")
    .replace(/\s+\n/g, "\n");
}

// --- Questions au paiement ---------------------------------------------------------------------------------------

export type FieldType = "text" | "tel" | "email";
export interface CheckoutField {
  id: string;
  label: string;
  type: FieldType;
  required: boolean;
}

export const MAX_FIELDS = 3;

export function parseCheckoutFields(raw: unknown): CheckoutField[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((f, i) => {
      const r = f && typeof f === "object" ? (f as Record<string, unknown>) : {};
      const label = text(r.label, 80);
      const type: FieldType = r.type === "tel" || r.type === "email" ? r.type : "text";
      return { id: `q${i + 1}`, label, type, required: r.required === true };
    })
    .filter((f) => f.label)
    .slice(0, MAX_FIELDS)
    .map((f, i) => ({ ...f, id: `q${i + 1}` }));
}

/** Vérifie les réponses de l'acheteur. Les réponses sont gardées sous le libellé de la question. */
export function checkAnswers(fields: CheckoutField[], raw: unknown): { ok: true; answers: Record<string, string> | null } | { ok: false; error: string } {
  if (!fields.length) return { ok: true, answers: null };
  const src = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const answers: Record<string, string> = {};
  for (const f of fields) {
    const v = text(src[f.id], 200);
    if (!v) {
      if (f.required) return { ok: false, error: `Réponds à : ${f.label}` };
      continue;
    }
    if (f.type === "tel" && !/^[0-9 +().-]{8,20}$/.test(v)) return { ok: false, error: `${f.label} : numéro invalide.` };
    if (f.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return { ok: false, error: `${f.label} : adresse e-mail invalide.` };
    answers[f.label] = v;
  }
  return { ok: true, answers: Object.keys(answers).length ? answers : null };
}

// --- Bannière promo ----------------------------------------------------------------------------------------------

export interface Banner {
  text: string;
  /** Fin du compte à rebours (ISO) ; null : pas de compte à rebours. */
  endsAt: string | null;
}

/** Bannière à afficher. « Jusqu'à la fin du prix promo » suit la date de la promo, renouvellement compris. */
export function bannerFor(raw: unknown, sale: EffectivePrice, now = new Date()): Banner | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const t = text(r.text, 140);
  if (!t) return null;
  let endsAt: string | null = null;
  if (r.untilSaleEnd === true) endsAt = sale.endsAt;
  else if (typeof r.endsAt === "string" && r.endsAt) endsAt = new Date(r.endsAt).toISOString();
  if (endsAt && new Date(endsAt).getTime() <= now.getTime()) return null;
  if (r.untilSaleEnd === true && !sale.endsAt) return null;
  return { text: t, endsAt };
}

/** « 2 j 05 h 12 min 09 s » ; null quand c'est fini. */
export function countdownParts(endsAt: string, now = Date.now()): { d: number; h: number; m: number; s: number } | null {
  const left = Math.floor((new Date(endsAt).getTime() - now) / 1000);
  if (left <= 0) return null;
  return { d: Math.floor(left / 86400), h: Math.floor((left % 86400) / 3600), m: Math.floor((left % 3600) / 60), s: left % 60 };
}

// --- Limite de ventes et nombre de ventes -------------------------------------------------------------------------

export type CountDisplay = "hidden" | "rounded" | "exact";

/** Places restantes, ou null s'il n'y a pas de limite. */
export function spotsLeft(limit: number | null, sold: number): number | null {
  if (!limit || limit < 1) return null;
  return Math.max(0, limit - sold);
}

/** Nombre de ventes affiché (toujours le vrai nombre, jamais gonflé). Sous 10 ventes, rien n'est affiché. */
export function salesCountLabel(n: number, mode: CountDisplay): string | null {
  if (mode === "hidden" || n < 10) return null;
  if (mode === "exact") return `${n.toLocaleString("fr-FR")} acheteurs`;
  const steps = [10000, 5000, 1000, 500, 100, 50, 10];
  const step = steps.find((s) => n >= s)!;
  return `${step.toLocaleString("fr-FR")}+ acheteurs`;
}

// --- Liens de campagne -------------------------------------------------------------------------------------------

/** Code court d'une campagne, gardé dans le lien (?src=…) et dans la commande. */
export function campaignCode(name: string): string {
  return (
    name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 32) || "campagne"
  );
}

// --- Messages automatiques ----------------------------------------------------------------------------------------

export type Trigger = "paid" | "abandoned" | "failed";

export const TRIGGERS: Record<Trigger, { label: string; hint: string }> = {
  paid: { label: "Après un achat", hint: "Merci, conseils d'utilisation, demande d'avis, autre produit…" },
  abandoned: { label: "Paiement commencé mais pas terminé", hint: "La personne a donné son e-mail puis n'a pas payé." },
  failed: { label: "Paiement refusé", hint: "Le paiement a échoué : propose de réessayer." },
};

export const DELAYS: { hours: number; label: string }[] = [
  { hours: 1, label: "1 heure après" },
  { hours: 24, label: "1 jour après" },
  { hours: 72, label: "3 jours après" },
  { hours: 168, label: "7 jours après" },
];

export const MAX_AUTOMATIONS = 6;

/** Un envoi est dû quand le délai est passé, sans rattraper les commandes trop anciennes (14 jours au plus). */
export function isDue(eventAt: Date, delayHours: number, now = new Date()): boolean {
  const due = eventAt.getTime() + delayHours * 3_600_000;
  return due <= now.getTime() && now.getTime() - due < 14 * DAY;
}
