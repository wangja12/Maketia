/**
 * Types de fichiers vendus : documents, archives et logiciels (Android, Windows, Mac).
 * Sert à donner le bon type au téléchargement, à vérifier qu'un fichier est bien ce que son
 * extension annonce, et à montrer à l'acheteur comment l'ouvrir ou l'installer.
 */
export type FileKind = "android" | "windows" | "mac" | "zip" | "rar" | "7z" | "other";

const EXT: Record<string, FileKind> = {
  apk: "android", aab: "android", xapk: "android",
  exe: "windows", msi: "windows",
  dmg: "mac", pkg: "mac",
  zip: "zip", rar: "rar", "7z": "7z",
};

const MIME: Record<string, string> = {
  apk: "application/vnd.android.package-archive",
  xapk: "application/octet-stream",
  aab: "application/octet-stream",
  exe: "application/vnd.microsoft.portable-executable",
  msi: "application/x-msi",
  dmg: "application/x-apple-diskimage",
  pkg: "application/octet-stream",
  zip: "application/zip",
  rar: "application/vnd.rar",
  "7z": "application/x-7z-compressed",
  pdf: "application/pdf",
  epub: "application/epub+zip",
};

export function extOf(name: string): string {
  const m = /\.([a-z0-9]{1,6})$/i.exec(name.trim());
  return m ? m[1].toLowerCase() : "";
}

export function fileKind(name: string): FileKind {
  return EXT[extOf(name)] ?? "other";
}

/** Un logiciel à installer (et donc à vérifier avec plus de soin). */
export function isApp(kind: FileKind): boolean {
  return kind === "android" || kind === "windows" || kind === "mac";
}

export function isArchive(kind: FileKind): boolean {
  return kind === "zip" || kind === "rar" || kind === "7z";
}

/** Type envoyé au navigateur : un APK doit être annoncé comme tel pour qu'Android propose l'installation. */
export function contentTypeFor(name: string, browserType = ""): string {
  return MIME[extOf(name)] ?? (browserType || "application/octet-stream");
}

function starts(head: Uint8Array, bytes: number[], at = 0): boolean {
  if (head.length < at + bytes.length) return false;
  return bytes.every((b, i) => head[at + i] === b);
}

/**
 * Le début du fichier correspond-il à son extension ?
 * true : oui ; false : non (fichier renommé, à refuser) ; null : on ne sait pas vérifier ce type.
 */
export function matchesSignature(name: string, head: Uint8Array): boolean | null {
  const ext = extOf(name);
  const PK = [0x50, 0x4b, 0x03, 0x04];
  const PK_EMPTY = [0x50, 0x4b, 0x05, 0x06];
  switch (ext) {
    case "apk": case "aab": case "xapk": case "zip": case "epub":
      return starts(head, PK) || starts(head, PK_EMPTY);
    case "exe":
      return starts(head, [0x4d, 0x5a]); // « MZ »
    case "msi":
      return starts(head, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
    case "pkg":
      return starts(head, [0x78, 0x61, 0x72, 0x21]); // « xar! »
    case "rar":
      return starts(head, [0x52, 0x61, 0x72, 0x21, 0x1a, 0x07]); // « Rar! »
    case "7z":
      return starts(head, [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c]);
    case "pdf":
      return starts(head, [0x25, 0x50, 0x44, 0x46]); // « %PDF »
    default:
      return null; // dmg et autres : signature en fin de fichier ou variable.
  }
}

/**
 * Types que personne ne vend honnêtement et qui servent surtout à piéger : scripts Windows,
 * raccourcis, économiseurs d'écran. Refusés à l'envoi.
 */
const FORBIDDEN = new Set([
  "scr", "pif", "com", "bat", "cmd", "vbs", "vbe", "js", "jse", "wsf", "wsh", "hta",
  "lnk", "cpl", "reg", "ps1", "psm1", "msc", "scf", "url", "inf", "gadget",
]);

/** Extensions de documents qu'un pirate met devant un exécutable : « facture.pdf.exe ». */
const DOC_LOOK = /\.(pdf|docx?|xlsx?|pptx?|txt|jpe?g|png|gif|webp|mp3|mp4|mov|epub)\s*\.[a-z0-9]{1,6}$/i;

/** Raison du refus d'un nom de fichier, ou null s'il est acceptable. */
export function refusedName(name: string): string | null {
  const ext = extOf(name);
  if (FORBIDDEN.has(ext)) return `Les fichiers .${ext} ne sont pas acceptés : ils servent surtout à piéger les appareils. Vends le logiciel complet (EXE, MSI, APK, DMG, PKG) ou une archive ZIP.`;
  if (isApp(fileKind(name)) && DOC_LOOK.test(name)) return "Ce nom fait passer un logiciel pour un document. Renomme le fichier avec une seule extension.";
  return null;
}

/** Nom affiché à l'acheteur : sans caractères invisibles qui retournent le texte (« fdp.exe » lu « exe.pdf »). */
export function cleanDisplayName(name: string): string {
  return name.replace(/[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "").trim().slice(0, 200) || "fichier";
}

/** Extraits gratuits : téléchargeables sans achat, donc jamais un logiciel ni une archive. */
export function sampleAllowed(name: string): boolean {
  const k = fileKind(name);
  return !isApp(k) && !isArchive(k) && !FORBIDDEN.has(extOf(name)) && extOf(name) !== "jar";
}

/**
 * État de vérification d'un fichier, enregistré avec lui :
 * ok (analysé, sain), pending (analyse pas encore faite), blocked (virus), mismatch (contenu ≠ extension),
 * unchecked (ancien état, avant l'antivirus).
 */
export type ScanStatus = "ok" | "pending" | "unchecked" | "blocked" | "mismatch";

export const SCAN_LABEL: Record<ScanStatus, string> = {
  ok: "Analysé par l'antivirus : rien de suspect",
  pending: "Analyse antivirus en cours",
  unchecked: "Pas encore analysé",
  blocked: "Bloqué : l'antivirus a trouvé un virus",
  mismatch: "Bloqué : le fichier ne correspond pas à son extension",
};

/**
 * L'acheteur peut-il télécharger ce fichier ?
 * Un logiciel ou une archive ne sort que s'il a été analysé et trouvé sain.
 * Un document (PDF, vidéo…) sort tant qu'il n'est ni bloqué ni en cours d'analyse.
 */
export function downloadAllowed(name: string, status: string | null): boolean {
  if (status === "blocked" || status === "mismatch" || status === "pending") return false;
  const k = fileKind(name);
  if (isApp(k) || isArchive(k)) return status === "ok";
  return true;
}
