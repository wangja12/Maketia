import { NextResponse } from "next/server";
import { one } from "@/lib/db/index.ts";
import { readCreationToken } from "@/lib/services/creation.ts";
import { downloadResponse } from "@/lib/storage.ts";

/** Téléchargement d'un fichier créé pour l'acheteur (images, plans filmés, visite montée). */
export async function GET(_req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const claims = await readCreationToken(token);
  if (!claims) return new NextResponse("Ce lien a expiré. Retourne sur ta page d'accès pour en obtenir un nouveau.", { status: 410 });
  const file = await one<{ storage_path: string; filename: string }>`
    select f.storage_path, f.filename from creation_files f join creation_jobs j on j.id = f.job_id
    where f.id = ${claims.c} and j.status in ('done', 'delivered')`;
  if (!file) return new NextResponse("Fichier introuvable.", { status: 404 });
  try {
    return await downloadResponse(file.storage_path, file.filename);
  } catch (e) {
    console.error("[creation]", e);
    return new NextResponse("Fichier momentanément indisponible.", { status: 503 });
  }
}
