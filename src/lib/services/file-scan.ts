import "server-only";
import { createHash } from "node:crypto";
import { fileKind, isApp, isArchive, matchesSignature, type ScanStatus } from "../core/file-kinds.ts";
import { readStoredBytes, readStoredHead } from "../storage.ts";

/** Taille au-delà de laquelle on ne lit pas tout le fichier pour calculer son empreinte. */
const HASH_MAX_BYTES = 200 * 1024 * 1024;

/**
 * Vérifie un fichier envoyé par un créateur, quand c'est un logiciel ou une archive :
 * 1. le début du fichier correspond à son extension (un .exe renommé en .apk est refusé) ;
 * 2. son empreinte SHA-256 est calculée (montrée à l'acheteur) ;
 * 3. si MALWAREBAZAAR_AUTH_KEY est réglée, l'empreinte est cherchée dans la base publique de virus connus d'abuse.ch.
 * Sans clé, le fichier reste « pas encore vérifié ». Plus tard, sur notre serveur, une analyse ClamAV pourra s'ajouter ici.
 * Retourne null pour les autres fichiers (PDF, images…), qui ne demandent pas ce contrôle.
 */
export async function inspectStoredFile(storagePath: string, filename: string): Promise<{ sha256: string | null; status: ScanStatus } | null> {
  const kind = fileKind(filename);
  if (!isApp(kind) && !isArchive(kind)) return null;
  try {
    const head = await readStoredHead(storagePath, 64);
    if (matchesSignature(filename, head) === false) return { sha256: null, status: "mismatch" };
    const bytes = await readStoredBytes(storagePath, HASH_MAX_BYTES);
    if (!bytes) return { sha256: null, status: "unchecked" };
    const sha256 = createHash("sha256").update(bytes).digest("hex");
    return { sha256, status: await lookupKnownMalware(sha256) };
  } catch (e) {
    console.error("[analyse fichier]", e);
    return { sha256: null, status: "unchecked" };
  }
}

async function lookupKnownMalware(sha256: string): Promise<ScanStatus> {
  const key = process.env.MALWAREBAZAAR_AUTH_KEY;
  if (!key) return "unchecked";
  try {
    const res = await fetch("https://mb-api.abuse.ch/api/v1/", {
      method: "POST",
      headers: { "Auth-Key": key, "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ query: "get_info", hash: sha256 }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return "unchecked";
    const data = (await res.json()) as { query_status?: string };
    if (data.query_status === "hash_not_found") return "ok";
    if (data.query_status === "ok") return "blocked";
    return "unchecked";
  } catch {
    return "unchecked";
  }
}
