import { NextResponse } from "next/server";
import { issueSignedToken, presignUrl } from "@vercel/blob";
import { one, q } from "@/lib/db/index.ts";
import { readDownloadToken } from "@/lib/services/downloads.ts";

export async function GET(req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const claims = await readDownloadToken(token);
  if (!claims) return new NextResponse("Ce lien a expiré. Retourne sur ta page d'accès pour en obtenir un nouveau.", { status: 410 });

  const file = await one<{ id: string; storage_path: string; grant_id: string; download_max: number; used: number }>`
    select f.id, f.storage_path, g.id as grant_id, p.download_max,
           (select count(*)::int from download_events d where d.grant_id = g.id and d.file_id = f.id) as used
    from access_grants g
    join product_files f on f.product_id = g.product_id
    join products p on p.id = g.product_id
    where g.id = ${claims.g} and f.id = ${claims.f} and not g.revoked and (not f.is_bump or g.includes_bump)`;
  if (!file) return new NextResponse("Fichier introuvable.", { status: 404 });
  if (file.used >= file.download_max) {
    return new NextResponse("Nombre maximum de téléchargements atteint pour ce fichier. Contacte le vendeur si tu as besoin d'aide.", { status: 429 });
  }

  let url: string;
  try {
    // Lien direct vers le stockage privé, valable 5 minutes seulement.
    const validUntil = Date.now() + 5 * 60_000;
    const signed = await issueSignedToken({ pathname: file.storage_path, operations: ["get"], validUntil });
    ({ presignedUrl: url } = await presignUrl(signed, { operation: "get", pathname: file.storage_path, access: "private", validUntil }));
  } catch (e) {
    console.error("[download]", e);
    return new NextResponse("Fichier momentanément indisponible.", { status: 503 });
  }

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
  await q`insert into download_events (grant_id, file_id, ip) values (${file.grant_id}, ${file.id}, ${ip})`;
  return NextResponse.redirect(url, 302);
}
