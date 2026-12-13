// Fichiers envoyés en base64 par l'IA du créateur (serveur MCP) : décodage, taille, type d'image réel.

/** Taille maximale d'un fichier envoyé par l'IA (le reste passe par le tableau de bord). */
export const MCP_FILE_MAX_BYTES = 3 * 1024 * 1024;

/** Décode du base64 (avec ou sans en-tête « data:…;base64, »). Renvoie null si ce n'en est pas. */
export function decodeBase64(input: string): Uint8Array | null {
  const raw = input.replace(/^data:[^,]*;base64,/, "").replace(/\s+/g, "");
  if (!raw || raw.length % 4 === 1 || !/^[A-Za-z0-9+/_-]*={0,2}$/.test(raw)) return null;
  const std = raw.replace(/-/g, "+").replace(/_/g, "/");
  try {
    const bin = atob(std + "=".repeat((4 - (std.length % 4)) % 4));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

const IMAGE_TYPES = {
  jpg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  webp: "image/webp",
  avif: "image/avif",
} as const;
export type ImageExt = keyof typeof IMAGE_TYPES;

/** Type d'image d'après les premiers octets du fichier (pas d'après son nom). */
export function sniffImage(b: Uint8Array): { ext: ImageExt; type: string } | null {
  const at = (i: number, ...xs: number[]) => xs.every((x, j) => b[i + j] === x);
  const ascii = (i: number, s: string) => [...s].every((ch, j) => b[i + j] === ch.charCodeAt(0));
  let ext: ImageExt | null = null;
  if (at(0, 0xff, 0xd8, 0xff)) ext = "jpg";
  else if (at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) ext = "png";
  else if (ascii(0, "GIF87a") || ascii(0, "GIF89a")) ext = "gif";
  else if (ascii(0, "RIFF") && ascii(8, "WEBP")) ext = "webp";
  else if (ascii(4, "ftypavif") || ascii(4, "ftypavis")) ext = "avif";
  return ext ? { ext, type: IMAGE_TYPES[ext] } : null;
}

export function randomHex(n = 8): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(n)), (x) => x.toString(16).padStart(2, "0")).join("");
}
