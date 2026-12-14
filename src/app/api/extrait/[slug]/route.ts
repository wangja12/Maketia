import { NextResponse } from "next/server";
import { one } from "@/lib/db/index.ts";
import { downloadResponse } from "@/lib/storage.ts";
import { clientIp, overLimit } from "@/lib/services/ratelimit.ts";

/**
 * Extrait gratuit d'un produit publié : GET /api/extrait/<slug>.
 * Seul le fichier marqué comme extrait par le créateur est servi, jamais les fichiers vendus.
 */
export async function GET(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const p = await one<{ sample_path: string | null; sample_filename: string | null }>`
    select sample_path, sample_filename from products where slug = ${slug} and status = 'published'`;
  if (!p?.sample_path || !p.sample_filename) return new NextResponse("Extrait introuvable.", { status: 404 });
  if (await overLimit("extrait", clientIp(req.headers), 30, 10)) {
    return new NextResponse("Trop de téléchargements d'affilée. Réessaie dans quelques minutes.", { status: 429 });
  }
  try {
    return await downloadResponse(p.sample_path, p.sample_filename);
  } catch (e) {
    console.error("[extrait]", e);
    return new NextResponse("Extrait momentanément indisponible.", { status: 503 });
  }
}
