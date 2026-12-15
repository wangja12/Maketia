import "server-only";
// Outils du serveur MCP de Maketia : ce que l'IA d'un créateur peut lire et faire sur SES produits.
// Le créateur délègue à son IA tout le réglage de ses produits : créer, fixer le prix, la fiche, les offres,
// les images, les fichiers, les modules et leçons, les pages et leur mise en test, la mise en vente.
//
// Restent fermés, pour protéger l'argent et les acheteurs :
// - l'argent : numéro de versement, clé Paystack, versements, remboursements, commandes payées ;
// - les acheteurs : aucun e-mail, nom ni numéro d'acheteur n'est lu ;
// - toute suppression (produit, fichier, page) et les clés d'accès elles-mêmes.
// Autres garde-fous : chaque requête filtre sur le créateur de la clé ; textes contrôlés comme dans l'éditeur
// (pas de faux témoignages ni de chiffres inventés) ; code libre affiché dans un cadre isolé (core/codepage.ts).

import { z } from "zod";
import { one, q } from "../db/index.ts";
import { removeStored, safeFileName, storeBytes } from "../storage.ts";
import { cleanDisplayName, contentTypeFor, fileKind, isApp, refusedName } from "../core/file-kinds.ts";
import { inspectStoredFile, refusalMessage } from "./file-scan.ts";
import { uniqueSlug } from "../core/slug.ts";
import { MCP_FILE_MAX_BYTES, decodeBase64, randomHex, sniffImage } from "../core/upload.ts";
import { siteUrl } from "../env.ts";
import { ANGLES, ANGLE_LIST, auditContent, validateShape, type Angle, type SalesPageContent } from "../core/salespage.ts";
import { ContentSchema } from "../core/salespage-schema.ts";
import { PALETTE_IDS, SECTION_LABELS, TEMPLATES, designFromTemplate, themeById, imageUrl, parseDesign, pickTemplate, type PageDesign } from "../core/design.ts";
import { CODE_MAX_CHARS, checkCode } from "../core/codepage.ts";
import { ToolError, textResult, type McpServer, type ToolDef, type ToolResult } from "../core/mcp.ts";
import { productMetrics } from "./metrics.ts";

/** Ce qu'une IA externe change sur un produit en vente devient une proposition : le créateur dit OUI ou NON. */
async function askCreator(creatorId: string, productId: string, kind: string, dedupe: string, message: string, payload: Record<string, unknown>) {
  await q`
    insert into proposals (creator_id, product_id, kind, message, payload, dedupe_key)
    values (${creatorId}, ${productId}, ${kind}, ${message}, ${JSON.stringify(payload)}::jsonb, ${dedupe})
    on conflict (product_id, dedupe_key) where status = 'pending'
    do update set message = excluded.message, payload = excluded.payload, created_at = now()`;
}
import { addSubtitles } from "./subtitles.ts";
import { SUBTITLE_LANGS } from "../core/subtitles.ts";

/** Pages en test (vues par les acheteurs) au maximum par produit. */
export const MAX_LIVE_PAGES = 6;
/** Pages au total (brouillons compris) au maximum par produit. */
export const MAX_PAGES = 12;

const Uuid = z.string().uuid();
const DesignInput = z
  .object({
    templateId: z.string().max(60).optional(),
    themeId: z.string().max(60).optional(),
    longueur: z.enum(["auto", "court", "moyen", "long"]).optional(),
  })
  .strict();

const Price = z.number().int().min(100).max(5_000_000);
const Brief = z
  .object({
    public: z.string().min(1).max(500),
    probleme: z.string().min(1).max(800),
    resultat: z.string().min(1).max(800),
    bonus: z.string().max(600).nullable().optional(),
    // Application ou logiciel : appareils et fonctions, pour une page qui parle d'installation et de compatibilité.
    appareils: z.array(z.enum(["android", "windows", "mac"])).max(3).optional(),
    fonctions_appli: z.string().max(800).nullable().optional(),
  })
  .strict();
/** Fiche de l'IA vers la fiche enregistrée. */
function briefFrom(f: z.infer<typeof Brief>) {
  return { audience: f.public, problem: f.probleme, result: f.resultat, bonus: f.bonus ?? null, platforms: f.appareils ?? [], appNotes: f.fonctions_appli ?? null };
}
const Offer = z.object({ titre: z.string().min(2).max(90), description: z.string().max(300), prix_fcfa: Price }).strict();
const B64_MAX = Math.ceil(MCP_FILE_MAX_BYTES / 3) * 4 + 200;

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
  creer_produit: z.object({ type: z.enum(["fichier", "formation"]), titre: z.string().min(2).max(120), prix_fcfa: Price, fiche: Brief }).strict(),
  modifier_produit: z
    .object({
      produit_id: Uuid,
      titre: z.string().min(2).max(120).optional(),
      prix_fcfa: Price.optional(),
      fiche: Brief.optional(),
      ajout_panier: Offer.nullable().optional(),
      offre_apres_achat: Offer.extend({ produit_livre_id: Uuid.nullable().optional() }).nullable().optional(),
      douleur_restante: z.string().max(400).nullable().optional(),
      telechargements: z.object({ heures: z.number().int().min(1).max(720), max: z.number().int().min(1).max(100) }).strict().optional(),
    })
    .strict(),
  publier_produit: z.object({ produit_id: Uuid, en_vente: z.boolean() }).strict(),
  changer_etat_page: z.object({ produit_id: Uuid, page_id: Uuid, etat: z.enum(["test", "pause", "gagnante"]) }).strict(),
  image_page: z
    .object({
      produit_id: Uuid,
      page_id: Uuid,
      emplacement: z.enum(["haut", "presentation", "questions", "createur"]),
      url: z.string().url().max(2000).nullable().optional(),
      base64: z.string().max(B64_MAX).optional(),
      nom: z.string().max(120).optional(),
    })
    .strict(),
  ajouter_fichier: z
    .object({ produit_id: Uuid, nom: z.string().min(1).max(160), base64: z.string().min(4).max(B64_MAX), pour_ajout_panier: z.boolean().optional() })
    .strict(),
  ajouter_module: z.object({ produit_id: Uuid, titre: z.string().min(1).max(120) }).strict(),
  sous_titres_lecon: z
    .object({ lecon_id: Uuid, langue: z.string().min(2).max(5), contenu: z.string().min(10).max(1_000_000) })
    .strict(),
  ajouter_lecon: z.object({ produit_id: Uuid, module_id: Uuid, titre: z.string().min(1).max(160), resume: z.string().max(1000).optional() }).strict(),
} as const;
type ToolName = keyof typeof Schemas;

function jsonSchema(s: z.ZodType): Record<string, unknown> {
  const out = z.toJSONSchema(s, { io: "input", unrepresentable: "any" }) as Record<string, unknown>;
  delete out.$schema;
  return out;
}

const W = { readOnlyHint: false, destructiveHint: false, openWorldHint: false } as const;

const META: Record<ToolName, Omit<ToolDef, "name" | "inputSchema">> = {
  creer_produit: {
    title: "Créer un produit",
    description:
      "Crée un produit en brouillon : type (fichier à télécharger ou formation en leçons), titre, prix en FCFA et fiche (pour qui, problème, résultat, bonus ; pour une application ou un logiciel, les appareils et ses fonctions). La fiche sert à écrire les pages. Le produit n'est pas en vente tant que publier_produit n'est pas appelé.",
    annotations: { ...W, idempotentHint: false },
  },
  modifier_produit: {
    title: "Modifier un produit",
    description:
      "Change le titre, le prix, la fiche, l'ajout au panier (petite offre cochée au paiement), l'offre après achat (avec éventuellement un autre produit du créateur livré automatiquement) et les limites de téléchargement. Ne donne que ce qui change ; null retire une offre.",
    annotations: { ...W, idempotentHint: true },
  },
  publier_produit: {
    title: "Mettre en vente ou retirer",
    description: "en_vente true propose la mise en vente au créateur, qui valide dans son espace (il faut au moins une page en test ou gagnante) ; false repasse le produit en brouillon tout de suite.",
    annotations: { ...W, idempotentHint: true },
  },
  changer_etat_page: {
    title: "Mettre une page en test ou en pause",
    description: `test : la page est montrée à une partie des visiteurs (${MAX_LIVE_PAGES} pages en test au plus). pause : plus personne ne la voit. gagnante : seule cette page est montrée, les autres passent en pause.`,
    annotations: { ...W, idempotentHint: true },
  },
  image_page: {
    title: "Mettre une image sur une page",
    description:
      "Place une image à un emplacement de la page (haut, presentation, questions, createur = photo du créateur). Donne soit url (adresse https d'une image), soit base64 (fichier JPEG, PNG, WebP, GIF ou AVIF de 3 Mo au plus) avec son nom. url null retire l'image.",
    annotations: { ...W, idempotentHint: true },
  },
  ajouter_fichier: {
    title: "Ajouter un fichier vendu",
    description:
      "Ajoute un fichier livré à l'acheteur (produit de type fichier), en base64, 3 Mo au plus. pour_ajout_panier true : le fichier est livré seulement avec l'ajout au panier. Les fichiers plus lourds s'envoient depuis le tableau de bord.",
    annotations: { ...W, idempotentHint: false },
  },
  ajouter_module: {
    title: "Ajouter un module de formation",
    description: "Ajoute un module à la fin d'une formation.",
    annotations: { ...W, idempotentHint: false },
  },
  sous_titres_lecon: {
    title: "Ajouter des sous-titres à une leçon",
    description: `Ajoute (ou remplace) les sous-titres d'une langue pour une leçon dont la vidéo est prête. contenu : le texte d'un fichier .srt ou .vtt. Langues : ${SUBTITLE_LANGS.map((l) => l.code).join(", ")}.`,
    annotations: { ...W, idempotentHint: true },
  },
  ajouter_lecon: {
    title: "Ajouter une leçon",
    description: "Ajoute une leçon (titre, résumé) à la fin d'un module. La vidéo de la leçon s'envoie ensuite depuis le tableau de bord.",
    annotations: { ...W, idempotentHint: false },
  },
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
      "Règles pour écrire une page : les 6 angles, les 6 mises en page, les 5 couleurs, la forme des textes, ce qui est interdit, et les règles du code libre (HTML). À lire une fois avant de créer une page.",
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  creer_page: {
    title: "Créer une page (en pause)",
    description:
      "Crée une nouvelle page de vente pour un produit, en pause : les acheteurs ne la voient pas tant qu'elle n'est pas mise en test (changer_etat_page). Les textes (contenu) sont obligatoires. Le design est facultatif (modèle, thème, couleur). Le champ html est facultatif : s'il est donné, la page s'affiche en code libre dans un cadre isolé, avec le formulaire de paiement Maketia en dessous.",
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
  modifier_page: {
    title: "Modifier une page",
    description:
      "Modifie une page : textes (contenu complet), design, ou code libre (html ; null pour revenir au modèle). Si la page est en test ou gagnante, les prochains visiteurs voient tout de suite le changement.",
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
  "Tu agis pour le créateur, sur ses propres produits. Commence par lister_produits (ou creer_produit), puis lire_produit, puis guide_des_pages.",
  "Tu peux tout régler pour lui : créer un produit, son prix, sa fiche, ses offres, ses fichiers, ses modules et leçons, ses pages, leurs images, les mettre en test, mettre le produit en vente.",
  `Jusqu'à ${MAX_PAGES} pages par produit, créées en pause ; ${MAX_LIVE_PAGES} en test au plus. Avant de mettre en vente ou de changer un prix, confirme avec le créateur.`,
  "Tu n'as accès ni à l'argent (versements, remboursements, commandes), ni aux acheteurs, et tu ne peux rien supprimer.",
  "Tu prépares, le créateur valide : mettre un produit en vente, changer le prix d'un produit en vente ou montrer une page de plus aux visiteurs devient une proposition qu'il accepte dans son espace (Accueil, À décider). Dis-le-lui.",
  "N'invente ni témoignage, ni nombre de clients, ni résultat chiffré : les pages ne montrent que des faits vrais sur le produit.",
  "Écris en français simple, en tutoyant le lecteur, sauf si le créateur demande autre chose.",
].join("\n");

const fmtLabel = (a: Angle) => ANGLES[a]?.label ?? a;
const etatLabel = (st: string) => (st === "winner" ? "gagnante" : st === "active" ? "en test" : "en pause");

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
    next = { ...designFromTemplate(t), themeId: base.themeId, accent: base.accent, heroImage: base.heroImage, aboutImage: base.aboutImage, faqImage: base.faqImage, creatorImage: base.creatorImage, length: base.length };
  }
  if (input.longueur) next.length = input.longueur;
  if (input.themeId) {
    if (!(PALETTE_IDS as readonly string[]).includes(input.themeId)) throw new ToolError(`Couleur inconnue : ${input.themeId}. Voir guide_des_pages.`);
    next.themeId = input.themeId;
    next.accent = null;
  }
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
      const [pages, extra, files, modules, lessons] = await Promise.all([
        q<{ id: string; label: string; angle: Angle; status: string; weight: number; content: unknown; design: unknown; custom_html: string | null; created_by: string }>`
          select id, label, angle, status, weight, content, design, custom_html, created_by from page_variants where product_id = ${p.id} order by label`,
        one<{ bump_title: string | null; bump_description: string | null; bump_price_xof: number | null; upsell_title: string | null; upsell_description: string | null; upsell_price_xof: number | null; upsell_product_id: string | null; offer_pain: string | null; download_ttl_hours: number; download_max: number }>`
          select bump_title, bump_description, bump_price_xof, upsell_title, upsell_description, upsell_price_xof, upsell_product_id, offer_pain, download_ttl_hours, download_max
          from products where id = ${p.id}`,
        q<{ id: string; filename: string; size_bytes: string | number | null; is_bump: boolean }>`
          select id, filename, size_bytes, is_bump from product_files where product_id = ${p.id} order by created_at`,
        q<{ id: string; title: string }>`select id, title from course_modules where product_id = ${p.id} order by position`,
        q<{ id: string; module_id: string; title: string; video_status: string | null }>`
          select id, module_id, title, video_status from lessons where product_id = ${p.id} order by position`,
      ]);
      const x = extra!;
      return textResult({
        produit: {
          id: p.id,
          titre: p.title,
          type: p.type === "course" ? "formation" : "fichier",
          prix_fcfa: p.price_xof,
          statut: p.status === "published" ? "en vente" : "brouillon",
          lien_public: `${site}/p/${p.slug}`,
          fiche: p.brief,
          ajout_panier: x.bump_title ? { titre: x.bump_title, description: x.bump_description, prix_fcfa: x.bump_price_xof } : null,
          offre_apres_achat: x.upsell_title
            ? { titre: x.upsell_title, description: x.upsell_description, prix_fcfa: x.upsell_price_xof, produit_livre_id: x.upsell_product_id }
            : null,
          douleur_restante: x.offer_pain,
          telechargements: { heures: x.download_ttl_hours, max: x.download_max },
          fichiers: files.map((f) => ({ id: f.id, nom: f.filename, octets: Number(f.size_bytes ?? 0), pour_ajout_panier: f.is_bump })),
          modules: modules.map((m) => ({
            id: m.id,
            titre: m.title,
            lecons: lessons.filter((l) => l.module_id === m.id).map((l) => ({ id: l.id, titre: l.title, video: l.video_status ?? "aucune" })),
          })),
        },
        pages: pages.map((v) => ({
          id: v.id,
          lettre: v.label,
          angle: v.angle,
          angle_nom: fmtLabel(v.angle),
          etat: v.status === "active" ? `en test (${v.weight} %)` : etatLabel(v.status),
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
      const design = applyDesign({ ...designFromTemplate(pickTemplate(a.angle, Math.floor(Math.random() * 1000))), length: "auto" }, a.design, a.angle);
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
      if (a.contenu === undefined && a.design === undefined && a.html === undefined) throw new ToolError("Rien à modifier : donne contenu, design ou html.");
      const content = (a.contenu as SalesPageContent | undefined) ?? v.content;
      if (a.contenu) checkContent(content);
      const html = a.html === undefined ? v.custom_html : a.html && a.html.trim() ? a.html : null;
      if (a.html) checkHtml(a.html);
      const base = v.design ? parseDesign(v.design, v.angle) : designFromTemplate(pickTemplate(v.angle));
      const design = applyDesign(base, a.design, v.angle);
      await q`
        update page_variants set content = ${JSON.stringify(content)}::jsonb, design = ${JSON.stringify(design)}::jsonb, custom_html = ${html}
        where id = ${v.id} and product_id = ${p.id}`;
      return textResult({ page_id: v.id, lettre: v.label, etat: etatLabel(v.status), code_libre: !!html, apercu: `${site}/p/${p.slug}?variante=${v.label}` });
    }

    case "creer_produit": {
      const a = parsed.data as z.infer<(typeof Schemas)["creer_produit"]>;
      const type = a.type === "formation" ? "course" : "file";
      const brief = briefFrom(a.fiche);
      const slug = uniqueSlug(a.titre, crypto.randomUUID().slice(0, 4));
      const row = await one<{ id: string }>`
        insert into products (creator_id, type, title, price_xof, slug, brief)
        values (${creatorId}, ${type}, ${a.titre}, ${a.prix_fcfa}, ${slug}, ${JSON.stringify(brief)}::jsonb)
        returning id`;
      if (type === "course") await q`insert into course_modules (product_id, title, position) values (${row!.id}, 'Module 1', 0)`;
      return textResult({
        produit_id: row!.id,
        statut: "brouillon",
        lien_public: `${site}/p/${slug}`,
        suite: type === "course" ? "Ajoute les modules et leçons, puis les pages (creer_page)." : "Ajoute le fichier vendu (ajouter_fichier), puis les pages (creer_page).",
      });
    }

    case "modifier_produit": {
      const a = parsed.data as z.infer<(typeof Schemas)["modifier_produit"]>;
      const p = await ownProduct(creatorId, a.produit_id);
      if (a.titre !== undefined) await q`update products set title = ${a.titre}, updated_at = now() where id = ${p.id}`;
      let pending: string | null = null;
      if (a.prix_fcfa !== undefined) {
        if (p.status === "published" && a.prix_fcfa !== p.price_xof) {
          // Produit en vente : un nouveau prix attend le OUI du créateur.
          await askCreator(creatorId, p.id, "mcp_price", "mcp_price", `Ton IA propose de passer « ${p.title} » de ${p.price_xof} à ${a.prix_fcfa} FCFA.`, { to: a.prix_fcfa });
          pending = "prix en attente de validation du créateur";
        } else {
          await q`update products set price_xof = ${a.prix_fcfa}, updated_at = now() where id = ${p.id}`;
        }
      }
      if (a.fiche !== undefined) {
        const brief = briefFrom(a.fiche);
        await q`update products set brief = ${JSON.stringify(brief)}::jsonb, updated_at = now() where id = ${p.id}`;
      }
      if (a.ajout_panier !== undefined) {
        const b = a.ajout_panier;
        await q`update products set bump_title = ${b?.titre ?? null}, bump_description = ${b?.description ?? null}, bump_price_xof = ${b?.prix_fcfa ?? null}, updated_at = now() where id = ${p.id}`;
      }
      if (a.offre_apres_achat !== undefined) {
        const u = a.offre_apres_achat;
        let delivered: string | null = null;
        if (u?.produit_livre_id) {
          const other = await one<{ id: string }>`select id from products where id = ${u.produit_livre_id} and creator_id = ${creatorId} and id <> ${p.id}`;
          if (!other) throw new ToolError("Le produit livré par l'offre après achat doit être un autre de tes produits.");
          delivered = other.id;
        }
        await q`
          update products set upsell_title = ${u?.titre ?? null}, upsell_description = ${u?.description ?? null},
            upsell_price_xof = ${u?.prix_fcfa ?? null}, upsell_product_id = ${u ? delivered : null}, updated_at = now()
          where id = ${p.id}`;
      }
      if (a.douleur_restante !== undefined) await q`update products set offer_pain = ${a.douleur_restante || null}, updated_at = now() where id = ${p.id}`;
      if (a.telechargements) {
        await q`update products set download_ttl_hours = ${a.telechargements.heures}, download_max = ${a.telechargements.max}, updated_at = now() where id = ${p.id}`;
      }
      return textResult({ produit_id: p.id, modifie: Object.keys(a).filter((k) => k !== "produit_id" && !(pending && k === "prix_fcfa")), ...(pending ? { en_attente: pending } : {}) });
    }

    case "publier_produit": {
      const a = parsed.data as z.infer<(typeof Schemas)["publier_produit"]>;
      const p = await ownProduct(creatorId, a.produit_id);
      if (a.en_vente) {
        const live = await one<{ n: number }>`select count(*)::int as n from page_variants where product_id = ${p.id} and status in ('active', 'winner')`;
        if (!live?.n) throw new ToolError("Mets au moins une page en test (changer_etat_page) avant de mettre le produit en vente.");
        if (p.status !== "published") {
          // L'IA prépare, le créateur valide : la mise en vente attend son OUI dans son espace.
          await askCreator(creatorId, p.id, "mcp_publish", "mcp_publish", `Ton IA propose de mettre « ${p.title} » en vente.`, {});
          return textResult({ produit_id: p.id, statut: "en attente de validation", ou: "Le créateur valide dans son espace Maketia (Accueil, À décider)." });
        }
      }
      await q`update products set status = ${a.en_vente ? "published" : "draft"}, updated_at = now() where id = ${p.id}`;
      return textResult({ produit_id: p.id, statut: a.en_vente ? "en vente" : "brouillon", lien_public: `${site}/p/${p.slug}` });
    }

    case "changer_etat_page": {
      const a = parsed.data as z.infer<(typeof Schemas)["changer_etat_page"]>;
      const p = await ownProduct(creatorId, a.produit_id);
      const v = await one<{ id: string; label: string }>`select id, label from page_variants where id = ${a.page_id} and product_id = ${p.id}`;
      if (!v) throw new ToolError("Page introuvable pour ce produit.");
      if (p.status === "published" && a.etat !== "pause") {
        // Montrer une page aux visiteurs d'un produit en vente : le créateur valide d'abord.
        await askCreator(creatorId, p.id, "mcp_page", `mcp_page_${v.id}`, `Ton IA propose de mettre la page ${v.label} de « ${p.title} » ${a.etat === "gagnante" ? "seule en ligne" : "en test"}.`, { variant_id: v.id, etat: a.etat });
        return textResult({ page_id: v.id, lettre: v.label, etat: "en attente de validation du créateur" });
      }
      if (a.etat === "gagnante") {
        await q`update page_variants set status = 'paused', weight = 0 where product_id = ${p.id} and id <> ${v.id}`;
        await q`update page_variants set status = 'winner', weight = 100 where id = ${v.id}`;
      } else if (a.etat === "test") {
        const live = await one<{ n: number }>`
          select count(*)::int as n from page_variants where product_id = ${p.id} and status in ('active', 'winner') and id <> ${v.id}`;
        if ((live?.n ?? 0) >= MAX_LIVE_PAGES) throw new ToolError(`${MAX_LIVE_PAGES} pages en test au maximum : mets-en une en pause d'abord.`);
        await q`update page_variants set status = 'active', weight = 50 where id = ${v.id}`;
      } else {
        await q`update page_variants set status = 'paused', weight = 0 where id = ${v.id}`;
      }
      return textResult({ page_id: v.id, lettre: v.label, etat: a.etat === "test" ? "en test" : a.etat === "gagnante" ? "gagnante" : "en pause" });
    }

    case "image_page": {
      const a = parsed.data as z.infer<(typeof Schemas)["image_page"]>;
      const p = await ownProduct(creatorId, a.produit_id);
      const v = await one<{ id: string; label: string; angle: Angle; design: unknown }>`
        select id, label, angle, design from page_variants where id = ${a.page_id} and product_id = ${p.id}`;
      if (!v) throw new ToolError("Page introuvable pour ce produit.");
      if ((a.url !== undefined) === (a.base64 !== undefined)) throw new ToolError("Donne soit url, soit base64 (pas les deux).");
      let src: string | null = null;
      if (a.base64 !== undefined) {
        const bytes = decodeBase64(a.base64);
        if (!bytes) throw new ToolError("base64 illisible.");
        if (bytes.byteLength > MCP_FILE_MAX_BYTES) throw new ToolError("Image trop lourde : 3 Mo au plus.");
        const img = sniffImage(bytes);
        if (!img) throw new ToolError("Ce n'est pas une image JPEG, PNG, WebP, GIF ou AVIF.");
        const base = safeFileName((a.nom ?? "image").replace(/\.[a-z0-9]+$/i, "")).slice(0, 60);
        const path = `produits/${creatorId}/${p.id}/images/${randomHex()}-${base}.${img.ext}`;
        await storeBytes(path, bytes, img.type);
        src = `/api/images?p=${encodeURIComponent(path)}`;
      } else if (a.url) {
        src = imageUrl(a.url);
        if (!src) throw new ToolError("L'adresse de l'image doit commencer par https://.");
      }
      const key = a.emplacement === "haut" ? "heroImage" : a.emplacement === "presentation" ? "aboutImage" : a.emplacement === "createur" ? "creatorImage" : "faqImage";
      const base = v.design ? parseDesign(v.design, v.angle) : designFromTemplate(pickTemplate(v.angle));
      const design = parseDesign({ ...base, [key]: src }, v.angle);
      await q`update page_variants set design = ${JSON.stringify(design)}::jsonb where id = ${v.id}`;
      return textResult({ page_id: v.id, lettre: v.label, emplacement: a.emplacement, image: src ? (src.startsWith("/") ? `${site}${src}` : src) : null });
    }

    case "ajouter_fichier": {
      const a = parsed.data as z.infer<(typeof Schemas)["ajouter_fichier"]>;
      const p = await ownProduct(creatorId, a.produit_id);
      if (p.type !== "file") throw new ToolError("Ce produit est une formation : ajoute plutôt des modules et des leçons.");
      const bytes = decodeBase64(a.base64);
      if (!bytes) throw new ToolError("base64 illisible.");
      if (bytes.byteLength > MCP_FILE_MAX_BYTES) throw new ToolError("Fichier trop lourd pour passer par l'IA : 3 Mo au plus. Envoie-le depuis le tableau de bord.");
      const nom = cleanDisplayName(a.nom);
      const badName = refusedName(nom);
      if (badName) throw new ToolError(badName);
      if (isApp(fileKind(nom))) throw new ToolError("Un logiciel s'envoie depuis le tableau de bord, où le créateur certifie qu'il en a le droit et qu'il ne contient rien de dangereux.");
      const path = `produits/${creatorId}/${p.id}/${randomHex()}-${safeFileName(nom)}`;
      await storeBytes(path, bytes, contentTypeFor(nom));
      const check = await inspectStoredFile(path, nom);
      const refusal = refusalMessage(check);
      if (refusal) {
        await removeStored(path).catch(() => {});
        throw new ToolError(refusal);
      }
      const row = await one<{ id: string }>`
        insert into product_files (product_id, storage_path, filename, size_bytes, is_bump, sha256, scan_status, scan_detail, scanned_at)
        values (${p.id}, ${path}, ${nom}, ${bytes.byteLength}, ${a.pour_ajout_panier ?? false}, ${check.sha256}, ${check.status},
          ${check.detail}, ${check.scanned ? new Date() : null})
        returning id`;
      return textResult({ fichier_id: row!.id, nom, octets: bytes.byteLength, analyse: check.status ?? "non analysé" });
    }

    case "ajouter_module": {
      const a = parsed.data as z.infer<(typeof Schemas)["ajouter_module"]>;
      const p = await ownProduct(creatorId, a.produit_id);
      if (p.type !== "course") throw new ToolError("Seule une formation a des modules.");
      const row = await one<{ id: string }>`
        insert into course_modules (product_id, title, position)
        values (${p.id}, ${a.titre}, (select count(*)::int from course_modules where product_id = ${p.id}))
        returning id`;
      return textResult({ module_id: row!.id, titre: a.titre });
    }

    case "ajouter_lecon": {
      const a = parsed.data as z.infer<(typeof Schemas)["ajouter_lecon"]>;
      const p = await ownProduct(creatorId, a.produit_id);
      const mod = await one<{ id: string }>`select id from course_modules where id = ${a.module_id} and product_id = ${p.id}`;
      if (!mod) throw new ToolError("Module introuvable pour ce produit.");
      const row = await one<{ id: string }>`
        insert into lessons (product_id, module_id, title, summary, position)
        values (${p.id}, ${mod.id}, ${a.titre}, ${a.resume ?? null}, (select count(*)::int from lessons where module_id = ${mod.id}))
        returning id`;
      return textResult({ lecon_id: row!.id, titre: a.titre, suite: "La vidéo de la leçon s'envoie depuis le tableau de bord." });
    }

    case "sous_titres_lecon": {
      const a = parsed.data as z.infer<(typeof Schemas)["sous_titres_lecon"]>;
      try {
        await addSubtitles({ creatorId, lessonId: a.lecon_id, languageCode: a.langue, raw: a.contenu, bytes: new TextEncoder().encode(a.contenu).byteLength });
      } catch (e) {
        throw new ToolError(e instanceof Error ? e.message : "Sous-titres refusés.");
      }
      return textResult({ lecon_id: a.lecon_id, langue: a.langue, etat: "en préparation chez l'hébergeur vidéo, affichés dans quelques minutes" });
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
    modeles: TEMPLATES.map((t) => ({ templateId: t.id, mise_en_page: t.name, style: t.style, angle: t.angle, sections: t.sections.map((x) => `${x.type}:${x.variant}`) })),
    couleurs: PALETTE_IDS.map((id) => ({ themeId: id, nom: themeById(id).name, couleur: themeById(id).accent })),
    note_couleurs: "Cinq couleurs sobres seulement : un modèle est une mise en page, pas une couleur.",
    sections_affichees: ["hero", "problem", "beforeAfter", "fit", "contents", "sample", "benefits", "objections", "faq", "ctaband", "creator", "reviews", "price"].map((s) => ({ type: s, nom: SECTION_LABELS[s as keyof typeof SECTION_LABELS] })),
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
      forWho: "Facultatif : 2 à 6 phrases « c'est pour toi si… », tirées de ce que le créateur a décrit.",
      notForWho: "Facultatif : 1 à 6 phrases honnêtes « ce n'est pas pour toi si… ».",
      creatorName: "Facultatif : nom public du créateur (sinon celui de son profil).",
      creatorBio: "Facultatif : présentation du créateur, uniquement avec ses propres mots ; ne l'invente jamais.",
    },
    longueur: "design.longueur : auto (selon le prix : moins de 5 000 FCFA courte, jusqu'à 25 000 moyenne, au-delà longue), court, moyen ou long.",
    blocs_automatiques: "L'extrait gratuit vient du fichier « extrait » du produit (tableau de bord) ; les avis viennent seulement d'acheteurs qui ont payé. Ces blocs n'apparaissent que s'ils existent.",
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
    limites: `Pages créées en pause, ${MAX_PAGES} pages au plus par produit, ${MAX_LIVE_PAGES} en test au plus (changer_etat_page).`,
    images: "image_page : adresse https ou fichier en base64 (3 Mo au plus). En code libre, les images de la page sont dans {{image_haut}}, {{image_presentation}} et {{image_questions}}.",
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
