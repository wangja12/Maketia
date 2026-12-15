import { NextResponse } from "next/server";
import { one, q } from "@/lib/db/index.ts";
import { readDownloadToken } from "@/lib/services/downloads.ts";
import { downloadResponse, readStoredBytes, safeFileName } from "@/lib/storage.ts";
import { isPdfName, watermarkLine, watermarkMark, WATERMARK_MAX_BYTES } from "@/lib/core/watermark-text.ts";
import { stampPdf } from "@/lib/services/watermark.ts";
import { downloadAllowed } from "@/lib/core/file-kinds.ts";
import { fillName } from "@/lib/core/personalize.ts";

export async function GET(req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const claims = await readDownloadToken(token);
  if (!claims) return new NextResponse("Ce lien a expiré. Retourne sur ta page d'accès pour en obtenir un nouveau.", { status: 410 });

  const file = await one<{
    id: string;
    storage_path: string;
    filename: string;
    scan_status: string | null;
    grant_id: string;
    download_max: number;
    used: number;
    pdf_watermark: boolean;
    buyer_email: string;
    buyer_name: string | null;
    reference: string;
    paid_at: string | Date | null;
    personalization: string | null;
  }>`
    select f.id, f.storage_path, f.filename, f.scan_status, g.id as grant_id, p.download_max, p.pdf_watermark,
           o.buyer_email, o.buyer_name, o.reference, o.paid_at, o.personalization,
           (select count(*)::int from download_events d where d.grant_id = g.id and d.file_id = f.id) as used
    from access_grants g
    join product_files f on f.product_id = g.product_id
    join products p on p.id = g.product_id
    join orders o on o.id = g.order_id
    where g.id = ${claims.g} and f.id = ${claims.f} and not g.revoked and (not f.is_bump or g.includes_bump)
      and coalesce(f.scan_status, '') not in ('blocked', 'mismatch')`;
  if (!file) return new NextResponse("Fichier introuvable.", { status: 404 });
  if (!downloadAllowed(file.filename, file.scan_status)) {
    return new NextResponse("Ce fichier est en cours d'analyse par notre antivirus. Réessaie dans quelques minutes depuis ta page d'accès.", { status: 423 });
  }
  if (file.used >= file.download_max) {
    return new NextResponse("Nombre maximum de téléchargements atteint pour ce fichier. Contacte le vendeur si tu as besoin d'aide.", { status: 429 });
  }

  let response: Response | null = null;
  try {
    // Livre personnalisé (prénom écrit dans les champs « prenom ») puis filigrane au nom de l'acheteur, si le créateur l'a demandé.
    const personal = !!file.personalization;
    if ((personal || file.pdf_watermark) && isPdfName(file.filename)) {
      let bytes: Uint8Array | null = await readStoredBytes(file.storage_path, WATERMARK_MAX_BYTES);
      let changed = false;
      if (bytes && personal) {
        const filled = await fillName(bytes, file.personalization!).catch((e) => {
          console.error("[download] prénom", e);
          return null;
        });
        if (filled) {
          bytes = filled;
          changed = true;
        }
      }
      if (bytes && file.pdf_watermark) {
        const line = watermarkLine({ name: file.buyer_name, email: file.buyer_email, reference: file.reference, date: new Date(file.paid_at ?? Date.now()) });
        const stamped = await stampPdf(bytes, line, watermarkMark({ name: file.buyer_name, email: file.buyer_email, reference: file.reference }));
        if (stamped) {
          bytes = stamped;
          changed = true;
        }
      }
      if (bytes && changed) {
        response = new Response(bytes as unknown as BodyInit, {
          headers: {
            "Content-Type": "application/pdf",
            "Content-Length": String(bytes.byteLength),
            "Content-Disposition": `attachment; filename="${safeFileName(file.filename)}"; filename*=UTF-8''${encodeURIComponent(file.filename)}`,
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
            "Content-Security-Policy": "sandbox; default-src 'none'",
          },
        });
      }
    }
    response ??= await downloadResponse(file.storage_path, file.filename);
  } catch (e) {
    console.error("[download]", e);
    return new NextResponse("Fichier momentanément indisponible.", { status: 503 });
  }

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
  const ua = (req.headers.get("user-agent") ?? "").slice(0, 300) || null;
  await q`insert into download_events (grant_id, file_id, ip, user_agent) values (${file.grant_id}, ${file.id}, ${ip}, ${ua})`;
  return response;
}
