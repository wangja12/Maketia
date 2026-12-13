import { currentUser } from "@/lib/auth/index.ts";
import { coursePass } from "@/lib/auth/course-pass.ts";
import { one, q } from "@/lib/db/index.ts";
import { fail, json } from "@/lib/http.ts";

/** Enregistre la progression d'un élève sur une leçon. */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { lessonId?: string; seconds?: number; completed?: boolean };
  if (!b.lessonId) return fail("Leçon manquante.");
  const user = await currentUser();
  let email = user?.email ?? null;
  if (!email) {
    // Accès direct ouvert après le paiement (cookie limité à une formation).
    const lesson = await one<{ product_id: string }>`select product_id from lessons where id::text = ${b.lessonId}`;
    email = lesson ? ((await coursePass(lesson.product_id))?.email ?? null) : null;
  }
  if (!email) return fail("Connexion requise.", 401);

  // L'élève doit avoir un accès valide au produit de cette leçon, avec l'adresse de sa session.
  const access = await one<{ grant_id: string; lesson_id: string }>`
    select g.id as grant_id, l.id as lesson_id
    from lessons l
    join access_grants g on g.product_id = l.product_id
    where l.id::text = ${b.lessonId} and not g.revoked and lower(g.buyer_email) = ${email.toLowerCase()}
    order by g.created_at
    limit 1`;
  if (!access) return fail("Accès introuvable.", 403);

  const seconds = Math.max(0, Math.round(Number(b.seconds) || 0));
  const completedAt = b.completed ? new Date().toISOString() : null;
  await q`
    insert into lesson_progress (grant_id, lesson_id, seconds_watched, completed_at, updated_at)
    values (${access.grant_id}, ${access.lesson_id}, ${seconds}, ${completedAt}, now())
    on conflict (grant_id, lesson_id) do update set
      seconds_watched = greatest(lesson_progress.seconds_watched, excluded.seconds_watched),
      completed_at = coalesce(lesson_progress.completed_at, excluded.completed_at),
      updated_at = now()`;
  return json({ ok: true });
}
