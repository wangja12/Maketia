// Fichier de sous-titres lu par Mux (adresse signée valable une heure), quand les fichiers sont sur notre disque.
import { readFile } from "node:fs/promises";
import { diskPath, storageDriver } from "@/lib/storage.ts";
import { readSubtitleToken } from "@/lib/services/subtitles.ts";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const path = await readSubtitleToken(token);
  if (!path || storageDriver() !== "disk") return new Response("Introuvable.", { status: 404 });
  try {
    const body = await readFile(diskPath(path));
    return new Response(body, { headers: { "Content-Type": "text/vtt; charset=utf-8", "Cache-Control": "no-store" } });
  } catch {
    return new Response("Introuvable.", { status: 404 });
  }
}
