import { serverClient } from "@/lib/supabase/server.ts";
import { adminClient } from "@/lib/supabase/admin.ts";
import { createDirectUpload } from "@/lib/services/mux.ts";
import { fail, json } from "@/lib/http.ts";
import { siteUrl } from "@/lib/env.ts";

/** Donne au créateur une URL pour envoyer la vidéo d'une leçon directement à Mux. */
export async function POST(req: Request) {
  const supabase = await serverClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return fail("Connexion requise.", 401);
  const { lessonId } = (await req.json().catch(() => ({}))) as { lessonId?: string };
  if (!lessonId) return fail("Leçon manquante.");

  // La sécurité par ligne garantit que la leçon appartient au créateur connecté.
  const { data: lesson } = await supabase.from("lessons").select("id").eq("id", lessonId).single();
  if (!lesson) return fail("Leçon introuvable.", 404);

  const upload = await createDirectUpload(lesson.id, siteUrl());
  await adminClient().from("lessons").update({ mux_upload_id: upload.id, video_status: "processing" }).eq("id", lesson.id);
  return json({ url: upload.url });
}
