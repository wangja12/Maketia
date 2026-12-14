import "server-only";
import { createReadStream } from "node:fs";
import { mkdir, rename, rm, stat } from "node:fs/promises";
import { open } from "node:fs/promises";
import path from "node:path";
import { contentTypeFor } from "./core/file-kinds.ts";
import { Readable } from "node:stream";

/**
 * Stockage des fichiers vendus, avec deux modes :
 * - « blob » : Vercel Blob privé (sur Vercel) ;
 * - « disk » : un dossier du serveur (STORAGE_DIR), pour notre propre hébergement.
 * STORAGE_DRIVER choisit ; sans elle, « blob » si BLOB_READ_WRITE_TOKEN existe, sinon « disk ».
 */
export type StorageDriver = "blob" | "disk";

export const MAX_FILE_BYTES = 2 * 1024 * 1024 * 1024;

export function storageDriver(): StorageDriver {
  const forced = process.env.STORAGE_DRIVER;
  if (forced === "blob" || forced === "disk") return forced;
  return process.env.BLOB_READ_WRITE_TOKEN ? "blob" : "disk";
}

function root(): string {
  return path.resolve(/* turbopackIgnore: true */ process.env.STORAGE_DIR || "/data/fichiers");
}

/** Chemin absolu sur le disque, refusé s'il sort du dossier de stockage. */
export function diskPath(pathname: string): string {
  const r = root();
  const full = path.resolve(/* turbopackIgnore: true */ r, pathname);
  if (!full.startsWith(r + path.sep)) throw new Error("Chemin de fichier invalide.");
  return full;
}

export function safeFileName(name: string): string {
  const base = name.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w.\-]+/g, "_").replace(/^\.+/, "");
  return (base || "fichier").slice(0, 120);
}

/** Écrit un flux sur le disque sans dépasser la taille maximale. Renvoie la taille écrite. */
export async function writeToDisk(pathname: string, body: ReadableStream<Uint8Array>): Promise<number> {
  const full = diskPath(pathname);
  await mkdir(path.dirname(full), { recursive: true, mode: 0o750 });
  const tmp = `${full}.part`;
  const fh = await open(tmp, "wx", 0o640);
  let size = 0;
  try {
    const reader = body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_FILE_BYTES) throw new Error("Fichier trop lourd (2 Go maximum).");
      await fh.write(value);
    }
  } catch (e) {
    await fh.close();
    await rm(tmp, { force: true });
    throw e;
  }
  await fh.close();
  await rename(tmp, full);
  return size;
}

export async function removeStored(pathname: string): Promise<void> {
  if (storageDriver() === "disk") {
    await rm(diskPath(pathname), { force: true });
    return;
  }
  const { del } = await import("@vercel/blob");
  await del(pathname);
}

/** Réponse de téléchargement : lien signé de 5 minutes (Blob) ou envoi direct du fichier (disque). */
export async function downloadResponse(pathname: string, filename: string): Promise<Response> {
  if (storageDriver() === "disk") {
    const full = diskPath(pathname);
    const info = await stat(full);
    const stream = Readable.toWeb(createReadStream(full)) as unknown as ReadableStream;
    return new Response(stream, {
      headers: {
        "Content-Type": contentTypeFor(filename),
        "Content-Length": String(info.size),
        "Content-Disposition": `attachment; filename="${safeFileName(filename)}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        // Le navigateur ne doit jamais afficher ni exécuter un fichier vendu sur notre site : il le télécharge.
        "Content-Security-Policy": "sandbox; default-src 'none'",
      },
    });
  }
  const { issueSignedToken, presignUrl } = await import("@vercel/blob");
  const validUntil = Date.now() + 5 * 60_000;
  const signed = await issueSignedToken({ pathname, operations: ["get"], validUntil });
  const { presignedUrl } = await presignUrl(signed, { operation: "get", pathname, access: "private", validUntil });
  return Response.redirect(presignedUrl, 302);
}

/** Enregistre un petit fichier déjà en mémoire (envoyé par l'IA du créateur via le serveur MCP). */
export async function storeBytes(pathname: string, bytes: Uint8Array, contentType: string): Promise<void> {
  if (storageDriver() === "disk") {
    const body = new ReadableStream<Uint8Array>({
      start(c) {
        c.enqueue(bytes);
        c.close();
      },
    });
    await writeToDisk(pathname, body);
    return;
  }
  const { put } = await import("@vercel/blob");
  await put(pathname, Buffer.from(bytes), { access: "private", contentType, addRandomSuffix: false });
}

/** Lit un fichier stocké en entier (pour le filigrane des PDF, limité en taille par l'appelant). */
export async function readStoredBytes(pathname: string, maxBytes: number): Promise<Uint8Array | null> {
  if (storageDriver() === "disk") {
    const full = diskPath(pathname);
    const info = await stat(full);
    if (info.size > maxBytes) return null;
    const { readFile } = await import("node:fs/promises");
    return new Uint8Array(await readFile(full));
  }
  const { issueSignedToken, presignUrl } = await import("@vercel/blob");
  const validUntil = Date.now() + 2 * 60_000;
  const signed = await issueSignedToken({ pathname, operations: ["get"], validUntil });
  const { presignedUrl } = await presignUrl(signed, { operation: "get", pathname, access: "private", validUntil });
  const res = await fetch(presignedUrl, { cache: "no-store" });
  if (!res.ok) throw new Error(`Lecture du fichier : ${res.status}`);
  const len = Number(res.headers.get("content-length") ?? 0);
  if (len > maxBytes) return null;
  const buf = new Uint8Array(await res.arrayBuffer());
  return buf.byteLength > maxBytes ? null : buf;
}

/** Lit les premiers octets d'un fichier stocké (pour vérifier qu'il est bien du type annoncé). */
export async function readStoredHead(pathname: string, bytes = 64): Promise<Uint8Array> {
  if (storageDriver() === "disk") {
    const fh = await open(diskPath(pathname), "r");
    try {
      const buf = new Uint8Array(bytes);
      const { bytesRead } = await fh.read(buf, 0, bytes, 0);
      return buf.subarray(0, bytesRead);
    } finally {
      await fh.close();
    }
  }
  const { issueSignedToken, presignUrl } = await import("@vercel/blob");
  const validUntil = Date.now() + 2 * 60_000;
  const signed = await issueSignedToken({ pathname, operations: ["get"], validUntil });
  const { presignedUrl } = await presignUrl(signed, { operation: "get", pathname, access: "private", validUntil });
  const res = await fetch(presignedUrl, { cache: "no-store", headers: { Range: `bytes=0-${bytes - 1}` } });
  if (!res.ok) throw new Error(`Lecture du début du fichier : ${res.status}`);
  return new Uint8Array(await res.arrayBuffer()).subarray(0, bytes);
}

/** Lit un fichier stocké morceau par morceau, sans le charger en mémoire (analyse antivirus, empreinte). */
export async function openStoredStream(pathname: string): Promise<AsyncIterable<Uint8Array>> {
  if (storageDriver() === "disk") return createReadStream(diskPath(pathname), { highWaterMark: 1024 * 1024 });
  const { issueSignedToken, presignUrl } = await import("@vercel/blob");
  const validUntil = Date.now() + 30 * 60_000;
  const signed = await issueSignedToken({ pathname, operations: ["get"], validUntil });
  const { presignedUrl } = await presignUrl(signed, { operation: "get", pathname, access: "private", validUntil });
  const res = await fetch(presignedUrl, { cache: "no-store" });
  if (!res.ok || !res.body) throw new Error(`Lecture du fichier : ${res.status}`);
  return res.body as unknown as AsyncIterable<Uint8Array>;
}
