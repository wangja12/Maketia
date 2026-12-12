import { currentUser } from "@/lib/auth/index.ts";
import { one, q } from "@/lib/db/index.ts";
import { createDirectUpload } from "@/lib/services/mux.ts";
import { fail, json } from "@/lib/http.ts";
import { siteUrl } from "@/lib/env.ts";

/** Donne au créateur une URL pour envoyer la vidéo d'une leçon directement à Mux. */
export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return fail("Connexion requise.", 401);
  const { lessonId } = (await req.json().catch(() => ({}))) as { lessonId?: string };
  if (!lessonId) return fail("Leçon manquante.");

  // La leçon doit appartenir à un produit du créateur connecté.
  const lesson = await one<{ id: string }>`
    select l.id from lessons l join products p on p.id = l.product_id
    where l.id::text = ${lessonId} and p.creator_id = ${user.id}`;
  if (!lesson) return fail("Leçon introuvable.", 404);

  const upload = await createDirectUpload(lesson.id, siteUrl());
  await q`update lessons set mux_upload_id = ${upload.id}, video_status = 'processing' where id = ${lesson.id}`;
  return json({ url: upload.url });
}
