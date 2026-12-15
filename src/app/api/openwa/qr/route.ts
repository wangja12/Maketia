// Code QR pour relier le numéro WhatsApp du créateur connecté (jamais celui d'un autre).
import { currentUser } from "@/lib/auth/index.ts";
import { one } from "@/lib/db/index.ts";
import { getQr } from "@/lib/services/openwa.ts";
import { fromBase64 } from "@/lib/core/encoding.ts";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await currentUser();
  if (!user) return new Response("Connecte-toi.", { status: 401 });
  const p = await one<{ wa_session_id: string | null }>`select wa_session_id from profiles where id = ${user.id}`;
  if (!p?.wa_session_id) return new Response("Introuvable.", { status: 404 });
  const qr = await getQr(p.wa_session_id);
  if (!qr) return new Response("Pas de code pour l'instant.", { status: 404 });
  const bytes = fromBase64(qr.slice("data:image/png;base64,".length));
  return new Response(new Blob([bytes as BlobPart], { type: "image/png" }), { headers: { "Cache-Control": "no-store" } });
}
