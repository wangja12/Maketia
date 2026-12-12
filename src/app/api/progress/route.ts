import { serverClient } from "@/lib/supabase/server.ts";
import { adminClient } from "@/lib/supabase/admin.ts";
import { fail, json } from "@/lib/http.ts";

/** Enregistre la progression d'un élève sur une leçon. */
export async function POST(req: Request) {
  const supabase = await serverClient();
  const { data: auth } = await supabase.auth.getUser();
  const email = auth.user?.email?.toLowerCase();
  if (!email) return fail("Connexion requise.", 401);
  const b = (await req.json().catch(() => ({}))) as { lessonId?: string; seconds?: number; completed?: boolean };
  if (!b.lessonId) return fail("Leçon manquante.");

  const db = adminClient();
  const { data: lesson } = await db.from("lessons").select("id, product_id").eq("id", b.lessonId).single();
  if (!lesson) return fail("Leçon introuvable.", 404);
  const { data: grant } = await db
    .from("access_grants")
    .select("id")
    .eq("product_id", lesson.product_id)
    .eq("revoked", false)
    .eq("buyer_email", email)
    .limit(1)
    .maybeSingle();
  if (!grant) return fail("Accès introuvable.", 403);

  const { data: existing } = await db.from("lesson_progress").select("seconds_watched, completed_at").eq("grant_id", grant.id).eq("lesson_id", lesson.id).maybeSingle();
  await db.from("lesson_progress").upsert({
    grant_id: grant.id,
    lesson_id: lesson.id,
    seconds_watched: Math.max(existing?.seconds_watched ?? 0, Math.round(b.seconds ?? 0)),
    completed_at: existing?.completed_at ?? (b.completed ? new Date().toISOString() : null),
    updated_at: new Date().toISOString(),
  });
  return json({ ok: true });
}
