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

/** État de vérification d'un fichier, enregistré avec lui. */
export type ScanStatus = "ok" | "unchecked" | "blocked" | "mismatch";

export const SCAN_LABEL: Record<ScanStatus, string> = {
  ok: "Vérifié : aucun virus connu",
  unchecked: "Pas encore vérifié",
  blocked: "Bloqué : virus connu",
  mismatch: "Bloqué : le fichier ne correspond pas à son extension",
};
