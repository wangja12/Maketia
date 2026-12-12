import { NextResponse } from "next/server";
import { adminClient } from "@/lib/supabase/admin.ts";
import { readDownloadToken } from "@/lib/services/downloads.ts";

export async function GET(req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const claims = await readDownloadToken(token);
  if (!claims) return new NextResponse("Ce lien a expiré. Retourne sur ta page d'accès pour en obtenir un nouveau.", { status: 410 });

  const db = adminClient();
  const { data: grant } = await db.from("access_grants").select("id, product_id, revoked, includes_bump").eq("id", claims.g).single();
  if (!grant || grant.revoked) return new NextResponse("Accès introuvable.", { status: 404 });

  const { data: file } = await db.from("product_files").select("id, product_id, storage_path, filename, is_bump").eq("id", claims.f).single();
  if (!file || file.product_id !== grant.product_id || (file.is_bump && !grant.includes_bump)) {
    return new NextResponse("Fichier introuvable.", { status: 404 });
  }

  const { data: product } = await db.from("products").select("download_max").eq("id", grant.product_id).single();
  const { count } = await db
    .from("download_events")
    .select("id", { count: "exact", head: true })
    .eq("grant_id", grant.id)
    .eq("file_id", file.id);
  if ((count ?? 0) >= (product?.download_max ?? 5)) {
    return new NextResponse("Nombre maximum de téléchargements atteint pour ce fichier. Contacte le vendeur si tu as besoin d'aide.", { status: 429 });
  }

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
  await db.from("download_events").insert({ grant_id: grant.id, file_id: file.id, ip });

  const { data: signed, error } = await db.storage.from("product-files").createSignedUrl(file.storage_path, 60, { download: file.filename });
  if (error || !signed) return new NextResponse("Fichier momentanément indisponible.", { status: 503 });
  return NextResponse.redirect(signed.signedUrl, 302);
}
