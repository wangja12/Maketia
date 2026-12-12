import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server.ts";
import { adminClient } from "@/lib/supabase/admin.ts";
import { playbackTokens } from "@/lib/services/mux.ts";
import { LessonPlayer } from "./LessonPlayer.tsx";

export const dynamic = "force-dynamic";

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
  if (!user?.email) redirect(`/connexion?next=/formation/${productId}`);
  const email = user.email.toLowerCase();
  const db = adminClient();

  const { data: product } = await db.from("products").select("id, title, type, creator_id, coaching_offer_url").eq("id", productId).single();
  if (!product || product.type !== "course") notFound();
  const isOwner = product.creator_id === user.id;
  const { data: grant } = await db
    .from("access_grants")
    .select("id")
    .eq("product_id", productId)
    .eq("buyer_email", email)
    .eq("revoked", false)
    .limit(1)
    .maybeSingle();
  if (!grant && !isOwner) {
    return (
      <main className="container narrow">
        <h1>Accès introuvable</h1>
        <p>Aucun achat de cette formation n'est lié à {email}. Connecte-toi avec l'adresse utilisée au moment du paiement.</p>
        <Link href="/mes-achats">Voir mes achats</Link>
      </main>
    );
  }

  const [{ data: modules }, { data: lessons }, progressRes] = await Promise.all([
    db.from("course_modules").select("id, title, position").eq("product_id", productId).order("position"),
    db.from("lessons").select("id, module_id, title, position, summary, mux_playback_id, video_status").eq("product_id", productId).order("position"),
    grant ? db.from("lesson_progress").select("lesson_id, completed_at").eq("grant_id", grant.id) : Promise.resolve({ data: [] as { lesson_id: string; completed_at: string | null }[] }),
  ]);
  const done = new Set((progressRes.data ?? []).filter((p) => p.completed_at).map((p) => p.lesson_id));
  const ordered = (modules ?? []).flatMap((m) => (lessons ?? []).filter((l) => l.module_id === m.id));
  const current = ordered.find((l) => l.id === lecon) ?? ordered.find((l) => !done.has(l.id)) ?? ordered[0];
  const tokens = current?.mux_playback_id && current.video_status === "ready" ? await playbackTokens(current.mux_playback_id) : null;
  const allDone = ordered.length > 0 && ordered.every((l) => done.has(l.id));

  return (
    <main className="container">
      <p><Link href="/mes-achats">← Mes achats</Link></p>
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
          {(modules ?? []).map((m) => (
            <div key={m.id}>
              <h3>{m.title}</h3>
              <ol>
                {(lessons ?? []).filter((l) => l.module_id === m.id).map((l) => (
                  <li key={l.id}>
                    <Link href={`/formation/${productId}?lecon=${l.id}`} style={{ fontWeight: l.id === current?.id ? 700 : 400 }}>
                      {l.title}
                    </Link>
                    {done.has(l.id) && " ✓"}
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </aside>
      </div>
    </main>
  );
}
