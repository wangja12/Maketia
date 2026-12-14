"use client";
// Éditeur visuel d'une page de vente : modèle, couleur, image, ordre et affichage des blocs,
// textes modifiables d'un clic dans l'aperçu ou dans le panneau, et réécriture d'un texte par l'IA.

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import type { Angle, SalesPageContent } from "@/lib/core/salespage.ts";
import { ANGLES } from "@/lib/core/salespage.ts";
import {
  SECTION_LABELS,
  PALETTE_IDS,
  TEMPLATES,
  designFromTemplate,
  sectionVariants,
  templateById,
  themeById,
  type PageDesign,
  type SectionType,
} from "@/lib/core/design.ts";
import { PageRenderer, setContentPath, type RenderProduct } from "./PageRenderer.tsx";

type Result = { ok: true } | { ok: false; error: string };
type RewriteResult = { ok: true; text: string } | { ok: false; error: string };

const VARIANT_LABELS: Record<string, string> = {
  split: "Texte et visuel",
  bold: "Centré",
  center: "Centré, image dessous",
  mirror: "Image à gauche",
  band: "Bande de couleur",
  timeline: "Étapes numérotées",
  numbers: "Chiffres",
  cards: "Cartes",
  list: "Liste",
  banner: "Encadré",
  quote: "Citation",
  columns: "Colonnes",
  checks: "Coches",
  grid: "Grille",
  steps: "Étapes",
  seal: "Encadré",
  big: "Encadré",
  box: "Clair",
  dark: "Sombre",
  accordion: "Accordéon",
  card: "Encadré",
  bento: "Mosaïque",
  strip: "Bande",
  line: "Étapes",
  photo: "Bandeau",
  editorial: "Magazine",
  letter: "Lettre",
  cinema: "Plein écran",
  program: "Bandeau et fiche",
  toc: "Sommaire",
  rules: "Filets",
  ticket: "Encadré fin",
  ps: "P.S.",
  syllabus: "Programme",
};

function getPath(c: SalesPageContent, path: string): string {
  let cur: unknown = c;
  for (const k of path.split(".")) {
    if (cur === null || typeof cur !== "object") return "";
    cur = Array.isArray(cur) ? cur[Number(k)] : (cur as Record<string, unknown>)[k];
  }
  return typeof cur === "string" ? cur : "";
}

function fieldsFor(type: SectionType, c: SalesPageContent): { path: string; label: string }[] {
  const list = (key: "problem" | "benefits" | "contents" | "before" | "after", label: string) =>
    (c[key] ?? []).map((_, i) => ({ path: `${key}.${i}`, label: `${label} ${i + 1}` }));
  const qa = (key: "faq" | "objections", label: string) =>
    (c[key] ?? []).flatMap((_, i) => [
      { path: `${key}.${i}.q`, label: `${label} ${i + 1}` },
      { path: `${key}.${i}.a`, label: `Réponse ${i + 1}` },
    ]);
  switch (type) {
    case "hero": return [{ path: "headline", label: "Titre" }, { path: "subheadline", label: "Sous-titre" }, { path: "cta", label: "Bouton" }];
    case "problem": return list("problem", "Douleur");
    case "promise": return [{ path: "promise", label: "Promesse" }];
    case "beforeAfter": return [...list("before", "Avant"), ...list("after", "Après")];
    case "benefits": return list("benefits", "Bénéfice");
    case "contents": return list("contents", "Élément");
    case "objections": return c.objections?.length ? qa("objections", "Objection") : qa("faq", "Question");
    case "bonus": return c.bonus ? [{ path: "bonus", label: "Bonus" }] : [];
    case "guarantee": return [{ path: "guarantee", label: "Garantie" }];
    case "price": return [{ path: "cta", label: "Bouton" }];
    case "faq": return qa("faq", "Question");
    // Les chiffres clés viennent du produit (programme, garantie, prix) : rien à écrire ici.
    case "facts": return [];
    case "how": return [];
    case "pay": return [];
    case "ctaband": return [{ path: "promise", label: "Phrase" }, { path: "cta", label: "Bouton" }];
  }
}

export function PageEditor({
  product,
  angle,
  initialContent,
  initialDesign,
  onSave,
  onRewrite,
  demo = false,
  draftKey,
  uploadImage,
}: {
  product: RenderProduct;
  angle: Angle;
  initialContent: SalesPageContent;
  initialDesign: PageDesign;
  onSave?: (content: SalesPageContent, design: PageDesign) => Promise<Result>;
  onRewrite?: (label: string, current: string, instruction: string) => Promise<RewriteResult>;
  demo?: boolean;
  /** Clé du brouillon gardé automatiquement sur l'appareil (par exemple l'identifiant de la page). */
  draftKey?: string;
  /** Envoie une image et renvoie son adresse ; absent en démo (lien https seulement). */
  uploadImage?: (file: File) => Promise<string>;
}) {
  const [content, setContent] = useState<SalesPageContent>(() => ({
    ...initialContent,
    before: initialContent.before?.length ? initialContent.before : initialContent.problem.slice(0, 3),
    after: initialContent.after?.length ? initialContent.after : initialContent.benefits.slice(0, 3),
  }));
  const [design, setDesign] = useState<PageDesign>(initialDesign);
  const [selected, setSelected] = useState<SectionType | null>("hero");
  const [desktop, setDesktop] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [dirty, setDirty] = useState(false);
  const [aiPath, setAiPath] = useState<string | null>(null);
  const [instruction, setInstruction] = useState("");
  const [pending, start] = useTransition();
  const theme = themeById(design.themeId);
  const storageKey = draftKey ? `mk_draft_${draftKey}` : null;
  const restored = useRef(false);

  // Brouillon : restauré au chargement s'il existe, puis gardé automatiquement à chaque modification.
  useEffect(() => {
    if (!storageKey || restored.current) return;
    restored.current = true;
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return;
      const d = JSON.parse(raw) as { content: SalesPageContent; design: PageDesign; at: number };
      if (d?.content && d?.design) {
        setContent(d.content);
        setDesign(d.design);
        setDirty(true);
        setMessage({ ok: true, text: `Brouillon non enregistré retrouvé (${new Date(d.at).toLocaleString("fr-FR")}).` });
      }
    } catch {
      /* brouillon illisible : on l'ignore */
    }
  }, [storageKey]);

  useEffect(() => {
    if (!storageKey || !dirty) return;
    const t = setTimeout(() => {
      try {
        localStorage.setItem(storageKey, JSON.stringify({ content, design, at: Date.now() }));
      } catch {
        /* stockage plein ou désactivé */
      }
    }, 600);
    return () => clearTimeout(t);
  }, [storageKey, dirty, content, design]);

  const groups = useMemo(() => {
    const mine = TEMPLATES.filter((t) => t.angle === angle);
    const others = TEMPLATES.filter((t) => t.angle !== angle);
    return { mine, others };
  }, [angle]);

  function change(path: string, value: string) {
    setContent((c) => setContentPath(c, path, value));
    setDirty(true);
  }
  function changeDesign(next: PageDesign) {
    setDesign(next);
    setDirty(true);
  }
  function move(i: number, dir: -1 | 1) {
    const s = [...design.sections];
    const j = i + dir;
    if (j < 0 || j >= s.length) return;
    [s[i], s[j]] = [s[j], s[i]];
    changeDesign({ ...design, sections: s });
  }
  function patchSection(i: number, patch: Partial<PageDesign["sections"][number]>) {
    changeDesign({ ...design, sections: design.sections.map((s, k) => (k === i ? { ...s, ...patch } : s)) });
  }

  function save() {
    if (!onSave) return;
    start(async () => {
      const r = await onSave(content, design);
      setMessage(r.ok ? { ok: true, text: "Page enregistrée." } : { ok: false, text: r.error });
      if (r.ok) {
        setDirty(false);
        if (storageKey) localStorage.removeItem(storageKey);
      }
    });
  }

  function askAi(path: string, label: string) {
    if (!onRewrite) {
      setMessage({ ok: false, text: "Dans la maquette, l'IA n'écrit pas : connecte-toi pour réécrire un texte avec l'IA." });
      return;
    }
    const current = getPath(content, path);
    start(async () => {
      const r = await onRewrite(label, current, instruction);
      if (r.ok) {
        change(path, r.text);
        setMessage({ ok: true, text: `${label} réécrit par l'IA. Relis-le avant d'enregistrer.` });
        setAiPath(null);
        setInstruction("");
      } else setMessage({ ok: false, text: r.error });
    });
  }

  const fields = selected ? fieldsFor(selected, content) : [];

  return (
    <div className="editor">
      <aside className="editor-panel">
        <div className="editor-group">
          <p className="editor-label">Modèle</p>
          <select
            value={design.templateId}
            onChange={(e) => {
              const t = templateById(e.target.value);
              if (t) changeDesign({ ...designFromTemplate(t), themeId: design.themeId, accent: design.accent, heroImage: design.heroImage, aboutImage: design.aboutImage, faqImage: design.faqImage });
            }}
          >
            {groups.mine.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
          <p className="small muted">Chaque modèle est une mise en page différente. En changer garde tes textes, tes images et ta couleur.</p>
        </div>

        <div className="editor-group editor-inline">
          <div>
            <p className="editor-label">Couleur</p>
            <div className="swatches" role="radiogroup" aria-label="Couleur de la page">
              {PALETTE_IDS.map((id) => {
                const t = themeById(id);
                const on = design.themeId === id && !design.accent;
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    title={t.name}
                    className={`swatch${on ? " on" : ""}`}
                    style={{ background: t.accent }}
                    onClick={() => changeDesign({ ...design, themeId: id, accent: null })}
                  />
                );
              })}
            </div>
            <p className="small muted">Cinq teintes sobres seulement, pour inspirer confiance.</p>
          </div>
        </div>

        <div className="editor-group">
          <p className="editor-label">Images de la page</p>
          <p className="small muted">Photo, couverture, capture d'écran, maquette : mets l'image de ton produit, quel qu'il soit. Sans image, l'emplacement disparaît de la page.</p>
          <ImageField label="Haut de page" value={design.heroImage ?? null} upload={uploadImage} onChange={(v) => changeDesign({ ...design, heroImage: v })} />
          <ImageField label="Présentation" value={design.aboutImage ?? null} upload={uploadImage} onChange={(v) => changeDesign({ ...design, aboutImage: v })} />
          <ImageField label="Questions (sur ordinateur)" value={design.faqImage ?? null} upload={uploadImage} onChange={(v) => changeDesign({ ...design, faqImage: v })} />
        </div>

        <div className="editor-group">
          <p className="editor-label">Blocs de la page</p>
          <ol className="editor-blocks">
            {design.sections.map((s, i) => (
              <li key={s.type} className={selected === s.type ? "on" : ""}>
                <button type="button" className="editor-block-name" onClick={() => setSelected(s.type)}>
                  {SECTION_LABELS[s.type]}
                  {s.hidden && <span className="muted"> (masqué)</span>}
                </button>
                <select value={s.variant} onChange={(e) => patchSection(i, { variant: e.target.value })} aria-label="Mise en page">
                  {sectionVariants(s.type).map((v) => <option key={v} value={v}>{VARIANT_LABELS[v] ?? v}</option>)}
                </select>
                <button type="button" title="Monter" onClick={() => move(i, -1)} disabled={i === 0}>↑</button>
                <button type="button" title="Descendre" onClick={() => move(i, 1)} disabled={i === design.sections.length - 1}>↓</button>
                {s.type !== "price" && (
                  <button type="button" title={s.hidden ? "Afficher" : "Masquer"} onClick={() => patchSection(i, { hidden: !s.hidden })}>
                    {s.hidden ? "Afficher" : "Masquer"}
                  </button>
                )}
              </li>
            ))}
          </ol>
        </div>

        {selected && (
          <div className="editor-group">
            <p className="editor-label">Textes : {SECTION_LABELS[selected]}</p>
            {fields.length === 0 && (
              <p className="small muted">
                {selected === "facts"
                  ? "Ces chiffres viennent du produit lui-même : nombre d'éléments du programme, garantie, prix et accès."
                  : selected === "how"
                    ? "Les quatre étapes décrivent le vrai parcours d'achat sur Maketia : bouton, paiement, e-mail, accès."
                    : selected === "pay"
                      ? "Les logos des moyens de paiement acceptés : Wave, Orange Money, MTN, Moov, Visa et Mastercard."
                      : "Ce bloc n'a pas de texte pour ce produit."}
              </p>
            )}
            {fields.map((f) => (
              <div key={f.path} className="editor-field">
                <div className="editor-field-head">
                  <label htmlFor={`f-${f.path}`}>{f.label}</label>
                  <button type="button" className="ai-btn" onClick={() => setAiPath(aiPath === f.path ? null : f.path)}>✦ Demander à l'IA</button>
                </div>
                <textarea id={`f-${f.path}`} rows={f.path.endsWith(".a") || f.path === "subheadline" ? 3 : 2} value={getPath(content, f.path)} onChange={(e) => change(f.path, e.target.value)} />
                {aiPath === f.path && (
                  <div className="ai-box">
                    <input
                      placeholder="Ex. plus court, plus émotionnel, parle des mamans qui travaillent…"
                      value={instruction}
                      onChange={(e) => setInstruction(e.target.value)}
                    />
                    <button type="button" className="button" disabled={pending} onClick={() => askAi(f.path, f.label)}>
                      {pending ? "L'IA écrit…" : "Réécrire"}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        <div className="editor-save">
          {message && <p className={message.ok ? "small ok" : "small error"} role="status">{message.text}</p>}
          {dirty && storageKey && <p className="small muted">Brouillon gardé automatiquement sur cet appareil.</p>}
          {demo ? (
            <p className="small muted">Maquette : tes changements restent sur cet appareil, rien n'est publié.</p>
          ) : (
            <button type="button" className="button primary" disabled={pending || !dirty} onClick={save}>
              {pending ? "Enregistrement…" : dirty ? "Enregistrer la page" : "Page enregistrée"}
            </button>
          )}
        </div>
      </aside>

      <div className="editor-stage">
        <div className="editor-stage-bar">
          <span className="small muted">Clique sur un texte de l'aperçu pour le modifier.</span>
          <div className="seg">
            <button type="button" className={!desktop ? "on" : ""} onClick={() => setDesktop(false)}>Téléphone</button>
            <button type="button" className={desktop ? "on" : ""} onClick={() => setDesktop(true)}>Ordinateur</button>
          </div>
        </div>
        <div className={desktop ? "preview-desk" : "preview-phone"}>
          <div className="preview-scroll">
            <PageRenderer
              content={content}
              design={design}
              product={product}
              edit={{ set: change, selected, onSection: setSelected }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}


/** Choix d'une image : envoi depuis l'appareil (si possible) ou lien https, avec aperçu et retrait. */
function ImageField({ label, value, onChange, upload }: { label: string; value: string | null; onChange: (v: string | null) => void; upload?: (file: File) => Promise<string> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !upload) return;
    if (!/^image\/(jpeg|png|webp|gif|avif)$/.test(file.type)) return setError("Choisis une image jpg, png, webp, gif ou avif.");
    if (file.size > 8 * 1024 * 1024) return setError("Image trop lourde : 8 Mo au maximum.");
    setBusy(true);
    setError("");
    try {
      onChange(await upload(file));
    } catch (err) {
      setError(`Échec de l'envoi : ${err instanceof Error ? err.message : "erreur inconnue"}`);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="editor-field image-field">
      <p className="editor-field-head"><label>{label}</label>{value && <button type="button" className="link-btn" onClick={() => onChange(null)}>Retirer</button>}</p>
      <div className="image-field-row">
        {value ? <img src={value} alt="" className="image-field-thumb" /> : <span className="image-field-thumb image-field-empty">Aucune</span>}
        <div className="image-field-inputs">
          {upload && (
            <label className="button secondary image-field-upload">
              {busy ? "Envoi…" : "Envoyer une image"}
              <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" onChange={pick} disabled={busy} hidden />
            </label>
          )}
          <input
            type="url"
            placeholder="ou colle un lien https://…"
            value={value && value.startsWith("https://") ? value : ""}
            onChange={(e) => onChange(e.target.value.trim() || null)}
          />
        </div>
      </div>
      {error && <p className="small error">{error}</p>}
    </div>
  );
}
