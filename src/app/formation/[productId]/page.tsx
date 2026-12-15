import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/lib/auth/index.ts";
import { coursePass } from "@/lib/auth/course-pass.ts";
import { one, q } from "@/lib/db/index.ts";
import { playbackTokens } from "@/lib/services/mux.ts";
import { LessonPlayer } from "./LessonPlayer.tsx";
import { AiChat } from "@/components/AiChat.tsx";
import { moduleOpensAt } from "@/lib/core/watermark-text.ts";

export const dynamic = "force-dynamic";
export const metadata = { title: "Ma formation", robots: { index: false, follow: false } };

export default async function CoursePage({
  params,
  searchParams,
}: {
  params: Promise<{ productId: string }>;
  searchParams: Promise<{ lecon?: string }>;
}) {
  const { productId } = await params;
  const { lecon } = await searchParams;
  const user = await currentUser();
  // Sans session : accès direct ouvert par la page de remerciement, pour cette formation seulement.
  const pass = user || !/^[0-9a-f-]{36}$/i.test(productId) ? null : await coursePass(productId);
  if (!user && !pass) return redirect(`/connexion?next=/formation/${productId}`);
  const email = (user?.email ?? pass!.email).toLowerCase();

  const product = await one<{ id: string; title: string; type: string; creator_id: string; coaching_offer_url: string | null; tutor_on: boolean }>`
    select id, title, type, creator_id, coaching_offer_url, (tutor and creation_key_enc is not null) as tutor_on from products where id::text = ${productId}`;
  if (!product || product.type !== "course") return notFound();
  const isOwner = !!user && product.creator_id === user.id;
  const grant = await one<{ id: string; created_at: string | Date }>`
    select id, created_at from access_grants
    where product_id = ${product.id} and lower(buyer_email) = ${email} and not revoked
    order by created_at limit 1`;
  if (!grant && !isOwner) {
    return (
      <main className="container narrow">
        <h1>Accès introuvable</h1>
        <p>Aucun achat de cette formation n'est lié à {email}. Connecte-toi avec l'adresse utilisée au moment du paiement.</p>
        <Link href="/mes-achats">Voir mes achats</Link>
      </main>
    );
  }

  const [modules, lessons, progress] = await Promise.all([
    q<{ id: string; title: string; position: number; unlock_after_days: number }>`
      select id, title, position, unlock_after_days from course_modules where product_id = ${product.id} order by position`,
    q<{ id: string; module_id: string; title: string; position: number; summary: string | null; mux_playback_id: string | null; video_status: string }>`
      select id, module_id, title, position, summary, mux_playback_id, video_status from lessons where product_id = ${product.id} order by position`,
    grant
      ? q<{ lesson_id: string; completed_at: unknown }>`select lesson_id, completed_at from lesson_progress where grant_id = ${grant.id}`
      : Promise.resolve([] as { lesson_id: string; completed_at: unknown }[]),
  ]);
  const done = new Set(progress.filter((p) => p.completed_at).map((p) => p.lesson_id));
  // Accès progressif : un module s'ouvre N jours après l'achat (le créateur voit tout).
  const purchased = grant ? new Date(grant.created_at) : new Date();
  const opensAt = new Map(modules.map((m) => [m.id, moduleOpensAt(purchased, isOwner ? 0 : m.unlock_after_days)]));
  const now = new Date();
  const isOpen = (moduleId: string) => (opensAt.get(moduleId) ?? now) <= now;
  const ordered = modules.filter((m) => isOpen(m.id)).flatMap((m) => lessons.filter((l) => l.module_id === m.id));
  const current = ordered.find((l) => l.id === lecon) ?? ordered.find((l) => !done.has(l.id)) ?? ordered[0];
  const tokens = current?.mux_playback_id && current.video_status === "ready" ? await playbackTokens(current.mux_playback_id) : null;
  const allDone = ordered.length > 0 && ordered.every((l) => done.has(l.id));

  return (
    <main className="container">
      <p><Link href="/mes-achats">← Mes achats</Link></p>
      {product.tutor_on && (
        <AiChat endpoint="/api/tuteur" productId={product.id} lessonId={current?.id ?? null} title="Poser une question" intro="Je suis le tuteur IA de cette formation. Pose-moi une question sur la leçon." />
      )}
      <h1>{product.title}</h1>
      <div style={{ display: "grid", gap: 24, gridTemplateColumns: "minmax(0, 2fr) minmax(220px, 1fr)" }}>
        <section>
          {current ? (
            <>
              <h2>{current.title}</h2>
              {tokens && current.mux_playback_id ? (
                <LessonPlayer lessonId={current.id} playbackId={current.mux_playback_id} tokens={tokens} email={email} title={current.title} />
              ) : (
                <p className="notice">La vidéo de cette leçon est en cours de préparation.</p>
              )}
              {current.summary && <p>{current.summary}</p>}
            </>
          ) : (
            <p>Cette formation n'a pas encore de leçon.</p>
          )}
          {allDone && product.coaching_offer_url && (
            <div className="card">
              <b>Bravo, tu as terminé la formation.</b> Pour aller plus loin avec un accompagnement personnalisé :{" "}
              <a href={product.coaching_offer_url} target="_blank" rel="noreferrer">découvrir le coaching</a>.
            </div>
          )}
        </section>
        <aside>
          {modules.map((m) => (
            <div key={m.id}>
              <h3>{m.title}</h3>
              {!isOpen(m.id) ? (
                <p className="small muted">S'ouvre le {opensAt.get(m.id)!.toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}.</p>
              ) : (
              <ol>
                {lessons.filter((l) => l.module_id === m.id).map((l) => (
                  <li key={l.id}>
                    <Link href={`/formation/${productId}?lecon=${l.id}`} style={{ fontWeight: l.id === current?.id ? 700 : 400 }}>
                      {l.title}
                    </Link>
                    {done.has(l.id) && " ✓"}
                  </li>
                ))}
              </ol>
              )}
            </div>
          ))}
        </aside>
      </div>
    </main>
  );
}
