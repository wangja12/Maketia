// Tuteur IA d'une formation : répond aux élèves à partir des titres, résumés et sous-titres des leçons.
// Il utilise la clé Gemini du créateur (le coût est pour lui) et ne s'ouvre que si le créateur l'a activé.
import { currentUser } from "@/lib/auth/index.ts";
import { coursePass } from "@/lib/auth/course-pass.ts";
import { one, q } from "@/lib/db/index.ts";
import { fail, json } from "@/lib/http.ts";
import { env } from "@/lib/env.ts";
import { decryptSecret } from "@/lib/core/cryptobox.ts";
import { fromUtf8 } from "@/lib/core/encoding.ts";
import { vttToText } from "@/lib/core/vtt.ts";
import { readStoredBytes } from "@/lib/storage.ts";
import { answerFromFacts } from "@/lib/services/ai.ts";
import { clientIp, overLimit } from "@/lib/services/ratelimit.ts";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { productId?: string; lessonId?: string | null; question?: string; history?: { q: string; a: string }[] } | null;
  const question = String(body?.question ?? "").trim();
  const productId = String(body?.productId ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(productId) || question.length < 2) return fail("Pose ta question.");
  if (await overLimit("tuteur", clientIp(req.headers), 30, 60)) return fail("Beaucoup de questions d'un coup : réessaie dans une heure.", 429);

  const user = await currentUser();
  const pass = user ? null : await coursePass(productId);
  const email = (user?.email ?? pass?.email ?? "").toLowerCase();
  if (!email) return fail("Connecte-toi pour poser une question.", 401);
  const p = await one<{ id: string; title: string; creator_id: string; tutor: boolean; creation_key_enc: string | null }>`
    select id, title, creator_id, tutor, creation_key_enc from products where id::text = ${productId} and type = 'course'`;
  if (!p || !p.tutor || !p.creation_key_enc) return fail("Le tuteur n'est pas activé pour cette formation.", 404);
  const owner = user?.id === p.creator_id;
  const grant = owner ? true : await one`select 1 from access_grants where product_id = ${p.id} and lower(buyer_email) = ${email} and not revoked limit 1`;
  if (!grant) return fail("Accès introuvable.", 403);

  const lessons = await q<{ id: string; title: string; summary: string | null; module: string }>`
    select l.id, l.title, l.summary, m.title as module from lessons l join course_modules m on m.id = l.module_id
    where l.product_id = ${p.id} order by m.position, l.position`;
  const current = lessons.find((l) => l.id === body?.lessonId) ?? null;
  let transcript = "";
  if (current) {
    const sub = await one<{ storage_path: string }>`
      select storage_path from lesson_subtitles where lesson_id = ${current.id} and status = 'ready' order by (language_code = 'fr') desc limit 1`;
    if (sub) {
      const bytes = await readStoredBytes(sub.storage_path, 400_000).catch(() => null);
      if (bytes) transcript = vttToText(fromUtf8(bytes)).slice(0, 8000);
    }
  }
  const facts = [
    `Formation : ${p.title}`,
    current ? `Leçon en cours : ${current.title}${current.summary ? ` — ${current.summary}` : ""}` : "",
    transcript ? `Ce qui est dit dans cette leçon : ${transcript}` : "",
    "Plan de la formation :",
    ...lessons.map((l) => `- ${l.module} / ${l.title}${l.summary ? ` : ${l.summary.slice(0, 300)}` : ""}`),
  ].filter(Boolean).join("\n");
  try {
    const key = await decryptSecret(p.creation_key_enc, env("ENCRYPTION_KEY"));
    const res = await answerFromFacts({ role: "le tuteur de cette formation, qui aide l'élève à comprendre les leçons", facts, question, history: body?.history, apiKey: key });
    return json(res);
  } catch (e) {
    console.error("[tuteur]", e instanceof Error ? e.message : e);
    return json({ answer: "Le tuteur n'est pas disponible pour le moment. Écris au créateur.", handoff: true });
  }
}
