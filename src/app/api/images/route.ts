import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { PAGE_IMAGE_PATH } from "@/lib/core/design.ts";
import { diskPath, storageDriver } from "@/lib/storage.ts";

const TYPES: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif", avif: "image/avif" };

/**
 * Images des pages de vente envoyées par les créateurs : GET /api/images?p=produits/<créateur>/<produit>/images/<fichier>.
 * Seul le dossier « images » d'un produit est servi, jamais les fichiers vendus.
 */
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams.get("p") ?? "";
  if (!PAGE_IMAGE_PATH.test(p)) return new Response("Image introuvable.", { status: 404 });
  const ext = p.split(".").pop()!.toLowerCase();
  if (storageDriver() === "disk") {
    try {
      const full = diskPath(p);
      const info = await stat(full);
      const stream = Readable.toWeb(createReadStream(full)) as unknown as ReadableStream;
      return new Response(stream, {
        headers: {
          "Content-Type": TYPES[ext] ?? "application/octet-stream",
          "Content-Length": String(info.size),
          "Cache-Control": "public, max-age=86400",
          "X-Content-Type-Options": "nosniff",
        },
      });
    } catch {
      return new Response("Image introuvable.", { status: 404 });
    }
  }
  const { issueSignedToken, presignUrl } = await import("@vercel/blob");
  const validUntil = Date.now() + 60 * 60_000;
  const signed = await issueSignedToken({ pathname: p, operations: ["get"], validUntil });
  const { presignedUrl } = await presignUrl(signed, { operation: "get", pathname: p, access: "private", validUntil });
  return new Response(null, { status: 302, headers: { Location: presignedUrl, "Cache-Control": "public, max-age=1800" } });
}
