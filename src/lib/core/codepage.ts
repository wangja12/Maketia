// Pages en « code libre » : du HTML écrit par l'IA du créateur (via le serveur MCP), affiché dans un cadre isolé.
//
// Isolation (voir CodeFrame) :
// - cadre <iframe sandbox="allow-scripts"> sans « allow-same-origin » : origine opaque, aucun accès aux
//   cookies, au stockage ni à la page Maketia autour ; pas de formulaires, pas de fenêtres, pas de navigation du haut ;
// - politique de sécurité (CSP) ajoutée en tête du document : aucune requête réseau sortante (connect-src 'none'),
//   images et vidéos seulement depuis Maketia, polices seulement depuis Google Fonts ;
// - le paiement ne se fait jamais dans le cadre : le bouton d'achat envoie un message, et Maketia affiche son
//   propre formulaire sous le cadre.

import { auditText } from "./salespage.ts";

export const CODE_MAX_CHARS = 200_000;

/** Repère du bouton d'achat dans le code : un élément avec data-maketia="acheter", ou un lien vers #acheter. */
export const BUY_SELECTOR = '[data-maketia="acheter"],a[href="#acheter"]';

export interface CodeValues {
  titre: string;
  prix: string;
  bouton: string;
  imageHaut?: string | null;
  imagePresentation?: string | null;
  imageQuestions?: string | null;
}

const FORBIDDEN_TAGS: { re: RegExp; why: string }[] = [
  { re: /<\s*(form|input|textarea|select)\b/i, why: "pas de formulaire dans la page : le paiement se fait dans le formulaire Maketia, sous la page" },
  { re: /<\s*(iframe|frame|object|embed|portal)\b/i, why: "pas de cadre ni d'objet intégré" },
  { re: /<\s*base\b/i, why: "pas de balise base" },
  { re: /<\s*meta\b[^>]*http-equiv/i, why: "pas de balise meta http-equiv" },
];

/** Texte visible approximatif : sans scripts, styles ni balises. */
export function visibleText(html: string): string {
  return html
    .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Contrôles avant d'enregistrer un code : taille, bouton d'achat, balises interdites, faux témoignages ou chiffres. */
export function checkCode(html: string): string[] {
  const errs: string[] = [];
  if (!html.trim()) errs.push("le code est vide");
  if (html.length > CODE_MAX_CHARS) errs.push(`le code dépasse ${CODE_MAX_CHARS} caractères`);
  if (!/data-maketia\s*=\s*["']acheter["']|href\s*=\s*["']#acheter["']/i.test(html)) {
    errs.push('il faut au moins un bouton d\'achat : data-maketia="acheter" ou un lien href="#acheter"');
  }
  for (const f of FORBIDDEN_TAGS) if (f.re.test(html)) errs.push(f.why);
  for (const why of auditText(visibleText(html))) errs.push(why);
  return errs;
}

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** Remplace {{titre}}, {{prix}}, {{bouton}}, {{image_haut}}, {{image_presentation}}, {{image_questions}}. */
export function fillPlaceholders(html: string, v: CodeValues): string {
  const map: Record<string, string> = {
    titre: v.titre,
    prix: v.prix,
    bouton: v.bouton,
    image_haut: v.imageHaut ?? "",
    image_presentation: v.imagePresentation ?? "",
    image_questions: v.imageQuestions ?? "",
  };
  return html.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (all, k: string) => (k in map ? escapeHtml(map[k]) : all));
}

/** Retire les balises d'enveloppe (doctype, html, head, body) : le document est reconstruit autour. */
export function stripWrappers(html: string): string {
  return html.replace(/<!doctype[^>]*>/gi, "").replace(/<\/?(html|head|body)\b[^>]*>/gi, "");
}

export function codeCsp(origin: string): string {
  const self = origin.replace(/\/$/, "");
  return [
    "default-src 'none'",
    "script-src 'unsafe-inline'",
    "style-src 'unsafe-inline' https://fonts.googleapis.com",
    "font-src https://fonts.gstatic.com data:",
    `img-src data: blob: ${self}`,
    `media-src ${self}`,
    "connect-src 'none'",
    "form-action 'none'",
    "frame-src 'none'",
    "base-uri 'none'",
  ].join("; ");
}

/** Petit script injecté avant le code : bouton d'achat, liens internes, hauteur du cadre. */
const BRIDGE = `(function(){
var P=function(m){try{parent.postMessage(m,"*")}catch(e){}};
document.addEventListener("click",function(e){
var t=e.target&&e.target.closest?e.target:null;if(!t)return;
if(t.closest(${JSON.stringify(BUY_SELECTOR)})){e.preventDefault();P({maketia:"acheter"});return;}
var a=t.closest("a[href]");if(!a)return;var h=a.getAttribute("href")||"";
e.preventDefault();
if(h.charAt(0)==="#"&&h.length>1){var el=document.getElementById(decodeURIComponent(h.slice(1)));if(el)P({maketia:"defiler",y:Math.round(el.getBoundingClientRect().top+window.scrollY)});}
},true);
var H=function(){var b=document.body;if(b)P({maketia:"hauteur",value:Math.ceil(Math.max(b.scrollHeight,b.getBoundingClientRect().height))})};
document.addEventListener("DOMContentLoaded",function(){H();if(window.ResizeObserver)new ResizeObserver(H).observe(document.body);});
addEventListener("load",H);
})();`;

/** Document complet affiché dans le cadre isolé. */
export function sandboxDocument(html: string, values: CodeValues, origin: string): string {
  const body = fillPlaceholders(stripWrappers(html), values);
  return (
    "<!doctype html><html lang=\"fr\"><head><meta charset=\"utf-8\">" +
    `<meta http-equiv="Content-Security-Policy" content="${escapeHtml(codeCsp(origin))}">` +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    "<style>html,body{margin:0}body{display:flow-root}</style>" +
    `<script>${BRIDGE}</script>` +
    `</head><body>${body}</body></html>`
  );
}
