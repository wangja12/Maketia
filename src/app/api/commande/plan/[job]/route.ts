import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth/index.ts";
import { one } from "@/lib/db/index.ts";
import { downloadResponse } from "@/lib/storage.ts";

/** Le créateur télécharge le fichier joint par l'acheteur (pour livrer à la main si la création automatique a échoué). */
export async function GET(_req: Request, ctx: { params: Promise<{ job: string }> }) {
  const { job } = await ctx.params;
  const user = await currentUser();
  if (!user) return new NextResponse("Connecte-toi d'abord.", { status: 401 });
  const row = await one<{ path: string | null; name: string | null }>`
    select o.creation_input_path as path, o.creation_input_name as name
    from creation_jobs j join orders o on o.id = j.order_id join products p on p.id = j.product_id
    where j.id::text = ${job} and p.creator_id = ${user.id}`;
  if (!row?.path) return new NextResponse("Fichier introuvable.", { status: 404 });
  return downloadResponse(row.path, row.name ?? "plan");
}
