// Pièce d'identité d'un vendeur : visible seulement par le propriétaire de Maketia, pour la vérifier.
import { currentUser } from "@/lib/auth/index.ts";
import { one } from "@/lib/db/index.ts";
import { downloadResponse } from "@/lib/storage.ts";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const user = await currentUser();
  if (!user) return new Response("Connecte-toi.", { status: 401 });
  const me = await one<{ is_platform_owner: boolean }>`select is_platform_owner from profiles where id = ${user.id}`;
  if (!me?.is_platform_owner) return new Response("Introuvable.", { status: 404 });
  const p = await one<{ kyc_doc_path: string | null }>`select kyc_doc_path from profiles where id::text = ${id}`;
  if (!p?.kyc_doc_path) return new Response("Introuvable.", { status: 404 });
  const res = await downloadResponse(p.kyc_doc_path, p.kyc_doc_path.split("/").pop() ?? "piece");
  res.headers.set("Cache-Control", "no-store");
  return res;
}
