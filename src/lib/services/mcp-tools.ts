import "server-only";
// Outils du serveur MCP de Maketia : ce que l'IA d'un créateur peut lire et faire sur SES produits.
//
// Garde-fous :
// - chaque requête filtre sur le créateur à qui appartient la clé ;
// - l'IA prépare des pages en pause (brouillons) : seul le créateur les met en ligne, dans son tableau de bord ;
// - l'IA ne modifie que les pages en pause, jamais une page que voient les acheteurs ;
// - textes contrôlés comme dans l'éditeur (pas de faux témoignages ni de chiffres inventés) ;
// - code libre contrôlé puis affiché dans un cadre isolé (voir core/codepage.ts) ;
// - ni prix, ni paiement, ni fichiers, ni suppression : rien de tout ça n'est exposé.

import { z } from "zod";
import { one, q } from "../db/index.ts";
import { siteUrl } from "../env.ts";
import { ANGLES, ANGLE_LIST, auditContent, validateShape, type Angle, type SalesPageContent } from "../core/salespage.ts";
import { ContentSchema } from "../core/salespage-schema.ts";
import { SECTION_LABELS, TEMPLATES, THEMES, designFromTemplate, parseDesign, pickTemplate, type PageDesign } from "../core/design.ts";
import { CODE_MAX_CHARS, checkCode } from "../core/codepage.ts";
import { ToolError, textResult, type McpServer, type ToolDef, type ToolResult } from "../core/mcp.ts";
import { productMetrics } from "./metrics.ts";

/** Pages en test (vues par les acheteurs) au maximum par produit. */
export const MAX_LIVE_PAGES = 6;
/** Pages au total (brouillons compris) au maximum par produit. */
export const MAX_PAGES = 12;

const Uuid = z.string().uuid();
const DesignInput = z
  .object({
    templateId: z.string().max(60).optional(),
    themeId: z.string().max(60).optional(),
    accent: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
  })
  .strict();

const Schemas = {
  lister_produits: z.object({}).strict(),
  lire_produit: z.object({ produit_id: Uuid }).strict(),
  guide_des_pages: z.object({}).strict(),
  creer_page: z
    .object({
      produit_id: Uuid,
      angle: z.enum(ANGLE_LIST as [Angle, ...Angle[]]),
      contenu: ContentSchema,
      design: DesignInput.optional(),
      html: z.string().max(CODE_MAX_CHARS).optional(),
    })
    .strict(),
  modifier_page: z
    .object({
      produit_id: Uuid,
      page_id: Uuid,
      contenu: ContentSchema.optional(),
      design: DesignInput.optional(),
      html: z.string().max(CODE_MAX_CHARS).nullable().optional(),
    })
    .strict(),
  statistiques_pages: z.object({ produit_id: Uuid, jours: z.number().int().min(1).max(365).optional() }).strict(),
} as const;
type ToolName = keyof typeof Schemas;

function jsonSchema(s: z.ZodType): Record<string, unknown> {
  const out = z.toJSONSchema(s, { io: "input", unrepresentable: "any" }) as Record<string, unknown>;
  delete out.$schema;
  return out;
}

const META: Record<ToolName, Omit<ToolDef, "name" | "inputSchema">> = {
  lister_produits: {
    title: "Lister mes produits",
    description: "Liste les produits du créateur : identifiant, titre, type (fichier ou formation), prix en FCFA, statut, nombre de pages.",
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  lire_produit: {
    title: "Lire un produit et ses pages",
    description:
      "Donne la fiche d'un produit (public visé, problème, résultat promis, bonus) et toutes ses pages de vente : angle, état (en test, gagnante, en pause), textes, design, code libre éventuel et lien d'aperçu. À lire avant d'écrire une page.",
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  guide_des_pages: {
    title: "Guide des pages Maketia",
    description:
      "Règles pour écrire une page : les 6 angles, les modèles et thèmes, la forme des textes, ce qui est interdit, et les règles du code libre (HTML). À lire une fois avant de créer une page.",
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  creer_page: {
    title: "Créer une page (brouillon)",
    description:
      "Crée une nouvelle page de vente pour un produit, en pause : les acheteurs ne la voient pas tant que le créateur ne l'a pas mise en test dans son tableau de bord. Les textes (contenu) sont obligatoires. Le design est facultatif (modèle, thème, couleur). Le champ html est facultatif : s'il est donné, la page s'affiche en code libre dans un cadre isolé, avec le formulaire de paiement Maketia en dessous.",
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
  modifier_page: {
    title: "Modifier une page en pause",
    description:
      "Modifie une page en pause : textes (contenu complet), design, ou code libre (html ; null pour revenir au modèle). Une page en test ou gagnante ne peut pas être modifiée ici : crée plutôt une nouvelle page.",
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  statistiques_pages: {
    title: "Statistiques des pages",
    description: "Visiteurs, clics sur le bouton, ventes, taux de conversion et revenu de chaque page d'un produit, sur les N derniers jours (30 par défaut).",
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
};

export const TOOL_DEFS: ToolDef[] = (Object.keys(Schemas) as ToolName[]).map((name) => ({
  name,
  ...META[name],
  inputSchema: jsonSchema(Schemas[name]),
}));

const INSTRUCTIONS = [
  "Serveur MCP de Maketia, la plateforme où le créateur vend ses produits digitaux en Mobile Money.",
  "Tu agis pour le créateur, sur ses propres produits. Commence par lister_produits, puis lire_produit, puis guide_des_pages.",
  `Tu peux préparer jusqu'à ${MAX_PAGES} pages par produit ; elles sont créées en pause. Le créateur choisit lui-même lesquelles mettre en test (${MAX_LIVE_PAGES} au maximum).`,
  "N'invente ni témoignage, ni nombre de clients, ni résultat chiffré : les pages ne montrent que des faits vrais sur le produit.",
  "Écris en français simple, en tutoyant le lecteur, sauf si le créateur demande autre chose.",
].join("\n");

const fmtLabel = (a: Angle) => ANGLES[a]?.label ?? a;

async function ownProduct(creatorId: string, productId: string) {
  const p = await one<{ id: string; title: string; type: "file" | "course"; price_xof: number; status: string; slug: string; brief: unknown }>`
    select id, title, type, price_xof, status, slug, brief from products where id = ${productId} and creator_id = ${creatorId}`;
  if (!p) throw new ToolError("Produit introuvable parmi les tiens. Utilise lister_produits pour voir les identifiants.");
  return p;
}

function checkContent(c: SalesPageContent) {
  const issues = [...validateShape(c), ...auditContent(c)];
  if (issues.length) throw new ToolError(`Textes refusés : ${issues.join(" ; ")}`);
}

function checkHtml(html: string) {
  const issues = checkCode(html);
  if (issues.length) throw new ToolError(`Code refusé : ${issues.join(" ; ")}`);
}

function applyDesign(base: PageDesign, input: z.infer<typeof DesignInput> | undefined, angle: Angle): PageDesign {
  if (!input) return base;
  let next: PageDesign = { ...base };
  if (input.templateId) {
    const t = TEMPLATES.find((x) => x.id === input.templateId);
    if (!t) throw new ToolError(`Modèle inconnu : ${input.templateId}. Voir guide_des_pages.`);
    next = { ...designFromTemplate(t), accent: base.accent, heroImage: base.heroImage, aboutImage: base.aboutImage, faqImage: base.faqImage };
  }
  if (input.themeId) {
    if (!THEMES.some((t) => t.id === input.themeId)) throw new ToolError(`Thème inconnu : ${input.themeId}. Voir guide_des_pages.`);
    next.themeId = input.themeId;
  }
  if (input.accent !== undefined) next.accent = input.accent;
  return parseDesign(next, angle);
}

function nextLabel(used: Set<string>): string {
  for (let c = 65; c < 91; c++) {
    const l = String.fromCharCode(c);
    if (!used.has(l)) return l;
  }
  throw new ToolError("Plus de lettre libre pour nommer la page.");
}

async function run(creatorId: string, name: ToolName, raw: Record<string, unknown>): Promise<ToolResult> {
  const parsed = Schemas[name].safeParse(raw);
  if (!parsed.success) {
    const why = parsed.error.issues.slice(0, 6).map((i) => `${i.path.join(".") || "(racine)"} : ${i.message}`).join(" ; ");
    throw new ToolError(`Arguments invalides : ${why}`);
  }
  const site = siteUrl();

  switch (name) {
    case "lister_produits": {
      const rows = await q<{ id: string; title: string; type: string; price_xof: number; status: string; slug: string; pages: number }>`
        select p.id, p.title, p.type, p.price_xof, p.status, p.slug,
               (select count(*)::int from page_variants v where v.product_id = p.id) as pages
        from products p where p.creator_id = ${creatorId} and p.status <> 'archived' order by p.created_at desc limit 100`;
      return textResult({
        produits: rows.map((r) => ({
          id: r.id,
          titre: r.title,
          type: r.type === "course" ? "formation" : "fichier",
          prix_fcfa: r.price_xof,
          statut: r.status === "published" ? "en ligne" : "brouillon",
          pages: r.pages,
          lien_public: `${site}/p/${r.slug}`,
        })),
      });
    }

    case "lire_produit": {
      const { produit_id } = parsed.data as z.infer<(typeof Schemas)["lire_produit"]>;
      const p = await ownProduct(creatorId, produit_id);
      const pages = await q<{ id: string; label: string; angle: Angle; status: string; weight: number; content: unknown; design: unknown; custom_html: string | null; created_by: string }>`
        select id, label, angle, status, weight, content, design, custom_html, created_by from page_variants where product_id = ${p.id} order by label`;
      return textResult({
        produit: {
          id: p.id,
          titre: p.title,
          type: p.type === "course" ? "formation" : "fichier",
          prix_fcfa: p.price_xof,
          statut: p.status === "published" ? "en ligne" : "brouillon",
          fiche: p.brief,
        },
        pages: pages.map((v) => ({
          id: v.id,
          lettre: v.label,
          angle: v.angle,
          angle_nom: fmtLabel(v.angle),
          etat: v.status === "winner" ? "gagnante" : v.status === "active" ? `en test (${v.weight} %)` : "en pause",
          modifiable: v.status === "paused",
          creee_par: v.created_by === "ia" ? "ton IA" : "Maketia",
          contenu: v.content,
          design: v.design ? parseDesign(v.design, v.angle) : null,
          html: v.custom_html,
          apercu: `${site}/p/${p.slug}?variante=${v.label}`,
        })),
        note: "L'aperçu ne s'ouvre que pour le créateur connecté.",
      });
    }

    case "guide_des_pages":
      return textResult(guide(site));

    case "creer_page": {
      const a = parsed.data as z.infer<(typeof Schemas)["creer_page"]>;
      const p = await ownProduct(creatorId, a.produit_id);
      const existing = await q<{ label: string }>`select label from page_variants where product_id = ${p.id}`;
      if (existing.length >= MAX_PAGES) {
        throw new ToolError(`Ce produit a déjà ${MAX_PAGES} pages. Modifie une page en pause plutôt que d'en créer une nouvelle.`);
      }
      const content = a.contenu as SalesPageContent;
      checkContent(content);
      if (a.html != null) checkHtml(a.html);
      const design = applyDesign(designFromTemplate(pickTemplate(a.angle, Math.floor(Math.random() * 1000))), a.design, a.angle);
      const label = nextLabel(new Set(existing.map((e) => e.label)));
      const row = await one<{ id: string }>`
        insert into page_variants (product_id, label, angle, content, design, custom_html, status, weight, created_by)
        values (${p.id}, ${label}, ${a.angle}, ${JSON.stringify(content)}::jsonb, ${JSON.stringify(design)}::jsonb,
                ${a.html ?? null}, 'paused', 0, 'ia')
        returning id`;
      return textResult({
        page_id: row!.id,
        lettre: label,
        etat: "en pause",
        apercu: `${site}/p/${p.slug}?variante=${label}`,
        suite: "Dis au créateur d'ouvrir l'aperçu, puis de mettre la page en test depuis son tableau de bord s'il la valide.",
      });
    }

    case "modifier_page": {
      const a = parsed.data as z.infer<(typeof Schemas)["modifier_page"]>;
      const p = await ownProduct(creatorId, a.produit_id);
      const v = await one<{ id: string; label: string; angle: Angle; status: string; content: SalesPageContent; design: unknown; custom_html: string | null }>`
        select id, label, angle, status, content, design, custom_html from page_variants where id = ${a.page_id} and product_id = ${p.id}`;
      if (!v) throw new ToolError("Page introuvable pour ce produit.");
      if (v.status !== "paused") {
        throw new ToolError("Cette page est vue par les acheteurs : elle ne peut pas être modifiée ici. Crée une nouvelle page avec creer_page.");
      }
      if (a.contenu === undefined && a.design === undefined && a.html === undefined) throw new ToolError("Rien à modifier : donne contenu, design ou html.");
      const content = (a.contenu as SalesPageContent | undefined) ?? v.content;
      if (a.contenu) checkContent(content);
      const html = a.html === undefined ? v.custom_html : a.html && a.html.trim() ? a.html : null;
      if (a.html) checkHtml(a.html);
      const base = v.design ? parseDesign(v.design, v.angle) : designFromTemplate(pickTemplate(v.angle));
      const design = applyDesign(base, a.design, v.angle);
      await q`
        update page_variants set content = ${JSON.stringify(content)}::jsonb, design = ${JSON.stringify(design)}::jsonb, custom_html = ${html}
        where id = ${v.id} and product_id = ${p.id} and status = 'paused'`;
      return textResult({ page_id: v.id, lettre: v.label, etat: "en pause", code_libre: !!html, apercu: `${site}/p/${p.slug}?variante=${v.label}` });
    }

    case "statistiques_pages": {
      const a = parsed.data as z.infer<(typeof Schemas)["statistiques_pages"]>;
      const p = await ownProduct(creatorId, a.produit_id);
      const jours = a.jours ?? 30;
      const [m, pages] = await Promise.all([
        productMetrics(p.id, jours),
        q<{ id: string; label: string; angle: Angle; status: string }>`select id, label, angle, status from page_variants where product_id = ${p.id} order by label`,
      ]);
      const pct = (x: number) => Math.round(x * 1000) / 10;
      return textResult({
        periode_jours: jours,
        total: { visiteurs: m.overall.visitors, ventes: m.overall.paid, revenu_fcfa: m.overall.revenue, conversion_pct: pct(m.overall.conversionRate) },
        pages: pages.map((v) => {
          const s = m.byVariant.get(v.id);
          return {
            lettre: v.label,
            angle: v.angle,
            etat: v.status,
            visiteurs: s?.visitors ?? 0,
            clics_bouton: s?.ctaClicks ?? 0,
            ventes: s?.paid ?? 0,
            revenu_fcfa: s?.revenue ?? 0,
            conversion_pct: s ? pct(s.conversionRate) : 0,
            partis_avant_25_pct: s ? pct(s.earlyBounceRate) : 0,
          };
        }),
        note: "Avec peu de visiteurs, les écarts entre pages ne veulent encore rien dire.",
      });
    }
  }
}

function guide(site: string) {
  return {
    angles: ANGLE_LIST.map((a) => ({ angle: a, nom: ANGLES[a].label, emotion: ANGLES[a].emotion, idee: ANGLES[a].brief })),
    modeles: TEMPLATES.map((t) => ({ templateId: t.id, nom: t.name, angle: t.angle, themeId: t.themeId })),
    themes: THEMES.map((t) => ({ themeId: t.id, nom: t.name, ambiance: t.mood, sombre: t.dark, couleur: t.accent })),
    sections_affichees: ["hero", "contents", "faq", "benefits", "price"].map((s) => ({ type: s, nom: SECTION_LABELS[s as keyof typeof SECTION_LABELS] })),
    contenu: {
      headline: "Grand titre, 140 caractères au plus.",
      subheadline: "Une à deux phrases sous le titre.",
      problem: "Liste de 0 à 8 phrases : la situation du lecteur aujourd'hui.",
      promise: "La transformation promise, sans chiffre inventé.",
      benefits: "Au moins 3 bénéfices (10 au plus), affichés en 3 colonnes.",
      contents: "Ce que contient le produit, une ligne par partie ou leçon.",
      bonus: "Texte du bonus, ou null.",
      guarantee: "Ce que le créateur garantit vraiment (peut rester vide).",
      faq: "Au moins 3 questions : [{ q, a }].",
      cta: "Texte du bouton d'achat, 80 caractères au plus.",
    },
    interdits: [
      "témoignages ou avis de clients",
      "nombre de clients, d'élèves ou d'acheteurs",
      "gains promis ou garantis, taux de réussite",
    ],
    code_libre: {
      quand: "Seulement si le créateur veut une page entièrement sur mesure. Sinon, les modèles suffisent et restent modifiables dans l'éditeur.",
      taille_max: `${CODE_MAX_CHARS} caractères`,
      bouton_achat: 'Obligatoire : au moins un élément avec data-maketia="acheter" (ou un lien href="#acheter"). Un clic fait défiler jusqu\'au formulaire de paiement Maketia, affiché sous ta page.',
      variables: "{{titre}}, {{prix}}, {{bouton}}, {{image_haut}}, {{image_presentation}}, {{image_questions}} sont remplacées par les vraies valeurs du produit.",
      autorise: "HTML, CSS dans <style>, JavaScript dans <script>, polices Google Fonts, liens internes #ancre.",
      bloque: [
        "formulaires et champs (form, input, textarea, select) : le paiement se fait seulement dans le formulaire Maketia",
        "cadres et objets (iframe, object, embed)",
        "toute requête réseau depuis le script (fetch, XMLHttpRequest, WebSocket)",
        `images et vidéos venant d'ailleurs que ${site} (les images envoyées par le créateur sont dans les variables) ou en data:`,
        "liens vers d'autres sites",
      ],
      affichage: "La page est affichée dans un cadre isolé qui prend toute la largeur ; pense d'abord au téléphone (390 px de large).",
    },
    limites: `Pages créées en pause, ${MAX_PAGES} pages au plus par produit, ${MAX_LIVE_PAGES} en test au plus. Seul le créateur met une page en test.`,
  };
}

export function mcpServer(creatorId: string): McpServer {
  return {
    name: "maketia",
    title: "Maketia",
    version: "1.0.0",
    instructions: INSTRUCTIONS,
    tools: TOOL_DEFS,
    call: (name, args) => run(creatorId, name as ToolName, args),
  };
}
