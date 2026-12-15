// Photo de profil envoyée par un créateur. Elle est faite pour être vue (espace créateur, boutique), donc publique.
import { one } from "@/lib/db/index.ts";
import { readStoredBytes } from "@/lib/storage.ts";

export const dynamic = "force-dynamic";

const TYPES: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp" };

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Introuvable.", { status: 404 });
  const p = await one<{ avatar_path: string | null }>`select avatar_path from profiles where id::text = ${id}`;
  if (!p?.avatar_path) return new Response("Introuvable.", { status: 404 });
  const bytes = await readStoredBytes(p.avatar_path, 600_000);
  if (!bytes) return new Response("Introuvable.", { status: 404 });
  const type = TYPES[p.avatar_path.split(".").pop()?.toLowerCase() ?? ""] ?? "image/jpeg";
  return new Response(new Blob([bytes as BlobPart]), {
    headers: { "Content-Type": type, "Cache-Control": "public, max-age=604800, immutable", "X-Content-Type-Options": "nosniff" },
  });
}
