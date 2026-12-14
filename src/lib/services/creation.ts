import "server-only";
import { one, q } from "../db/index.ts";
import { env, envOptional, siteUrl } from "../env.ts";
import { decryptSecret } from "../core/cryptobox.ts";
import { signToken, verifyToken, type TokenPayload } from "../core/tokens.ts";
import { readStoredBytes, storeBytes } from "../storage.ts";
import { sendMail } from "./email.ts";
import { notifyCreator } from "./notify.ts";
import {
  MAX_ATTEMPTS,
  PLAN_SCHEMA,
  PLANNER_PROMPT,
  cleanShotPlan,
  clipPrompt,
  explainGeminiError,
  findMedia,
  imagePrompt,
  interactionState,
  parseCreation,
  type CreationSettings,
  type ShotPlan,
} from "../core/made-to-order.ts";

// Création sur commande, reprise du projet Kazio : plan de l'acheteur → 6 images réalistes → 6 plans filmés → montage (48 s environ).
// Tout passe par la clé Gemini du créateur. Chaque appel à advanceJob fait une petite étape puis rend la main :
// la page d'attente, la tâche planifiée et l'appel lancé juste après le paiement la font avancer, sans jamais se marcher dessus.

const API = "https://generativelanguage.googleapis.com/v1beta";
const TEXT_MODEL = () => envOptional("CREATION_TEXT_MODEL") ?? "gemini-3.1-flash-lite";
const IMAGE_MODEL = () => envOptional("CREATION_IMAGE_MODEL") ?? "gemini-nano-banana-2.1";
const VIDEO_MODEL = () => envOptional("CREATION_VIDEO_MODEL") ?? "gemini-omni-flash-preview";
const PLAN_MAX_BYTES = 8 * 1024 * 1024;
const MEDIA_MAX_BYTES = 60 * 1024 * 1024;

interface JobState {
  plan?: ShotPlan;
  manualLink?: string;
  images?: (string | null)[]; // id du fichier de chaque vue
  clips?: { interaction?: string; file?: string; failed?: string; tries?: number }[];
  assembled?: boolean;
  notified?: boolean;
}

interface JobRow {
  id: string;
  order_id: string;
  product_id: string;
  status: string;
  step: string;
  state: JobState;
  attempts: number;
}

class GeminiError extends Error {
  constructor(message: string, readonly retry: boolean) {
    super(message);
  }
}

async function gemini(key: string, path: string, body?: unknown, timeoutMs = 120_000): Promise<Record<string, unknown>> {
  const res = await fetch(`${API}/${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
    cache: "no-store",
  });
  const text = await res.text();
  if (!res.ok) {
    const err = new GeminiError(explainGeminiError(res.status, text), res.status === 429 || res.status >= 500);
    (err as GeminiError & { status?: number }).status = res.status;
    throw err;
  }
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new GeminiError("Réponse illisible du service Gemini.", true);
  }
}

/** Démarre une interaction (image ou vidéo). Forme de Kazio d'abord, puis la forme simple si l'API la refuse. */
async function interact(key: string, model: string, content: Part[], responseFormat: Record<string, unknown>, background: boolean) {
  const base = { model, response_format: responseFormat, ...(background ? { background: true } : {}) };
  try {
    return await gemini(key, "interactions", { ...base, input: [{ type: "user_input", content }] }, background ? 60_000 : 150_000);
  } catch (e) {
    if ((e as { status?: number }).status !== 400) throw e;
    return gemini(key, "interactions", { ...base, input: content }, background ? 60_000 : 150_000);
  }
}

async function mediaBytes(key: string, raw: unknown, kind: "image" | "video"): Promise<Uint8Array> {
  const m = findMedia(raw, kind);
  if (m?.data) return new Uint8Array(Buffer.from(m.data, "base64"));
  if (m?.uri) {
    const host = new URL(m.uri).hostname;
    if (!/(^|\.)googleapis\.com$|(^|\.)googleusercontent\.com$/.test(host)) throw new GeminiError("Adresse de fichier inattendue.", false);
    const res = await fetch(m.uri, { headers: host.endsWith("googleapis.com") ? { "x-goog-api-key": key } : {}, signal: AbortSignal.timeout(120_000) });
    if (!res.ok) throw new GeminiError(`Téléchargement du résultat impossible (${res.status}).`, true);
    const buf = new Uint8Array(await res.arrayBuffer());
    if (buf.byteLength > MEDIA_MAX_BYTES) throw new GeminiError("Résultat trop lourd.", false);
    return buf;
  }
  throw new GeminiError(kind === "video" ? "Aucune vidéo renvoyée (contenu filtré ?)." : "Aucune image renvoyée.", false);
}

// --- Lancement ----------------------------------------------------------------------------------------------------

/** Appelé une fois la commande payée : crée la tâche si le produit est fait sur commande et que le plan est joint. */
export async function startCreation(orderId: string): Promise<string | null> {
  const row = await one<{ id: string }>`
    insert into creation_jobs (order_id, product_id)
    select o.id, o.product_id from orders o join products p on p.id = o.product_id
    where o.id = ${orderId} and p.creation is not null and o.creation_input_path is not null
    on conflict (order_id) do nothing
    returning id`;
  return row?.id ?? null;
}

/** Fait avancer les tâches en cours (tâche planifiée). */
export async function advanceDueJobs(budgetMs = 240_000): Promise<{ advanced: number }> {
  const until = Date.now() + budgetMs;
  const jobs = await q<{ id: string }>`
    select id from creation_jobs where status in ('queued', 'running') and (locked_until is null or locked_until < now())
    order by updated_at limit 20`;
  let advanced = 0;
  for (const j of jobs) {
    if (Date.now() > until - 60_000) break;
    if (await advanceJob(j.id, Math.min(55_000, until - Date.now() - 5_000))) advanced++;
  }
  return { advanced };
}

/**
 * Une étape d'une tâche. Le verrou en base garantit qu'un seul appel travaille à la fois.
 * Retourne false si la tâche est déjà prise, finie ou introuvable.
 */
export async function advanceJob(jobId: string, budgetMs = 50_000): Promise<boolean> {
  const job = await one<JobRow>`
    update creation_jobs set locked_until = now() + interval '3 minutes', status = 'running', updated_at = now()
    where id = ${jobId} and status in ('queued', 'running') and (locked_until is null or locked_until < now())
    returning id, order_id, product_id, status, step, state, attempts`;
  if (!job) return false;
  const until = Date.now() + budgetMs;
  const state: JobState = job.state ?? {};
  let step = job.step;
  try {
    const ctx = await context(job);
    while (Date.now() < until - 15_000) {
      const next = await runStep(ctx, step, state, until);
      await q`update creation_jobs set step = ${next}, state = ${JSON.stringify(state)}::jsonb, updated_at = now() where id = ${job.id}`;
      if (next === "done") {
        await finish(ctx, state);
        break;
      }
      if (next === step && step === "clips") break; // les vidéos tournent chez Google : on repassera
      step = next;
    }
    await q`update creation_jobs set locked_until = null where id = ${job.id}`;
  } catch (e) {
    const retry = e instanceof GeminiError ? e.retry : true;
    const message = e instanceof Error ? e.message.slice(0, 300) : "Erreur inconnue.";
    console.error("[creation]", job.id, message);
    const attempts = job.attempts + 1;
    const failed = !retry || attempts >= MAX_ATTEMPTS;
    await q`
      update creation_jobs set attempts = ${attempts}, error = ${message}, locked_until = null, updated_at = now(),
             state = ${JSON.stringify(state)}::jsonb, step = ${step},
             status = ${failed ? "failed" : "running"}, finished_at = ${failed ? new Date() : null}
      where id = ${job.id}`;
    if (failed) await warnFailure(job, message).catch((err) => console.error("[creation] alerte", err));
  }
  return true;
}

interface Ctx {
  job: JobRow;
  key: string;
  settings: CreationSettings;
  plan: { path: string; mime: string };
}

async function context(job: JobRow): Promise<Ctx> {
  const row = await one<{ creation: unknown; creation_key_enc: string | null; creation_input_path: string | null; creation_input_name: string | null }>`
    select p.creation, p.creation_key_enc, o.creation_input_path, o.creation_input_name
    from creation_jobs j join products p on p.id = j.product_id join orders o on o.id = j.order_id where j.id = ${job.id}`;
  const settings = parseCreation(row?.creation);
  if (!row || !settings) throw new GeminiError("Ce produit n'est plus réglé pour la création automatique.", false);
  if (!row.creation_key_enc) throw new GeminiError("Le créateur n'a pas enregistré de clé Gemini.", false);
  if (!row.creation_input_path) throw new GeminiError("Aucun plan n'a été joint à la commande.", false);
  const key = await decryptSecret(row.creation_key_enc, env("ENCRYPTION_KEY"));
  const name = (row.creation_input_name ?? "").toLowerCase();
  const mime = name.endsWith(".pdf") ? "application/pdf" : name.endsWith(".png") ? "image/png" : name.endsWith(".webp") ? "image/webp" : "image/jpeg";
  return { job, key, settings, plan: { path: row.creation_input_path, mime } };
}

type FilePart = { type: "image" | "document"; data: string; mime_type: string };
type Part = FilePart | { type: "text"; text: string };

async function planPart(ctx: Ctx): Promise<FilePart> {
  const bytes = await readStoredBytes(ctx.plan.path, PLAN_MAX_BYTES);
  if (!bytes) throw new GeminiError("Le plan joint est introuvable ou trop lourd.", false);
  return { type: ctx.plan.mime === "application/pdf" ? "document" : "image", data: Buffer.from(bytes).toString("base64"), mime_type: ctx.plan.mime };
}

async function saveFile(jobId: string, bytes: Uint8Array, name: string, mime: string, position: number): Promise<string> {
  const path = `creations/${jobId}/${Date.now().toString(36)}-${name}`;
  await storeBytes(path, bytes, mime);
  const row = await one<{ id: string }>`
    insert into creation_files (job_id, storage_path, filename, mime, size_bytes, position)
    values (${jobId}, ${path}, ${name}, ${mime}, ${bytes.byteLength}, ${position}) returning id`;
  return row!.id;
}

async function runStep(ctx: Ctx, step: string, state: JobState, until: number): Promise<string> {
  const { key, settings, job } = ctx;
  if (step === "plan") {
    const plan = await planPart(ctx);
    const res = await gemini(key, `models/${TEXT_MODEL()}:generateContent`, {
      systemInstruction: { parts: [{ text: PLANNER_PROMPT }] },
      contents: [{
        role: "user",
        parts: [
          { inline_data: { mime_type: plan.mime_type, data: plan.data } },
          { text: `Prepare the 6 views.${settings.instruction ? ` Creator's direction: ${settings.instruction}` : ""}` },
        ],
      }],
      generationConfig: { responseMimeType: "application/json", responseJsonSchema: PLAN_SCHEMA },
    });
    const parts = ((res.candidates as { content?: { parts?: { text?: string }[] } }[] | undefined)?.[0]?.content?.parts ?? []);
    const text = parts.map((p) => p.text ?? "").join("");
    let parsed: unknown = null;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
    const shots = cleanShotPlan(parsed);
    if (!shots) throw new GeminiError("Le plan n'a pas pu être lu. Un plan plus net (PDF ou photo bien droite) aide.", true);
    state.plan = shots;
    state.images = shots.views.map(() => null);
    return "images";
  }

  if (step === "images") {
    const plan = state.plan!;
    const images = (state.images ??= plan.views.map(() => null));
    const planIn = await planPart(ctx);
    let ref: Part | null = null;
    if (images[0]) {
      const f = await one<{ storage_path: string }>`select storage_path from creation_files where id = ${images[0]}`;
      const b = f ? await readStoredBytes(f.storage_path, PLAN_MAX_BYTES) : null;
      if (b) ref = { type: "image", data: Buffer.from(b).toString("base64"), mime_type: "image/png" };
    }
    for (let i = 0; i < plan.views.length; i++) {
      if (images[i]) continue;
      if (Date.now() > until - 40_000) return "images";
      const view = plan.views[i];
      const content: Part[] = [planIn, ...(ref ? [ref] : []), { type: "text", text: imagePrompt(plan, view, !!ref, settings.instruction) }];
      const res = await interact(key, IMAGE_MODEL(), content, { type: "image", aspect_ratio: "16:9", image_size: "1K" }, false);
      const bytes = await mediaBytes(key, res, "image");
      images[i] = await saveFile(job.id, bytes, `${String(i + 1).padStart(2, "0")}-${slugName(view.label)}.png`, "image/png", i);
      if (i === 0) ref = { type: "image", data: Buffer.from(bytes).toString("base64"), mime_type: "image/png" };
      await q`update creation_jobs set state = ${JSON.stringify(state)}::jsonb, updated_at = now() where id = ${job.id}`;
    }
    return settings.kind === "visit_video" ? "clips" : "done";
  }

  if (step === "clips") {
    const plan = state.plan!;
    const clips = (state.clips ??= plan.views.map((): { interaction?: string; file?: string; failed?: string; tries?: number } => ({})));
    for (let i = 0; i < plan.views.length; i++) {
      const c = clips[i];
      if (c.file || c.failed || c.interaction || !state.images?.[i]) continue;
      if (Date.now() > until - 20_000) return "clips";
      const f = await one<{ storage_path: string }>`select storage_path from creation_files where id = ${state.images[i]}`;
      const b = f ? await readStoredBytes(f.storage_path, PLAN_MAX_BYTES) : null;
      if (!b) {
        c.failed = "image introuvable";
        continue;
      }
      const view = plan.views[i];
      const res = await interact(key, VIDEO_MODEL(), [
        { type: "image", data: Buffer.from(b).toString("base64"), mime_type: "image/png" },
        { type: "text", text: clipPrompt(view, settings.instruction) },
      ], { type: "video", aspect_ratio: "16:9", resolution: "720p", duration: `${view.seconds}s` }, true);
      const id = typeof res.id === "string" ? res.id : typeof res.name === "string" ? res.name.split("/").pop() : null;
      if (!id) throw new GeminiError("Le service vidéo n'a pas renvoyé d'identifiant.", true);
      c.interaction = id;
    }
    for (let i = 0; i < clips.length; i++) {
      const c = clips[i];
      if (!c.interaction || c.file || c.failed) continue;
      if (Date.now() > until - 25_000) return "clips";
      const it = await gemini(key, `interactions/${encodeURIComponent(c.interaction)}`, undefined, 60_000);
      const s = interactionState(it);
      if (s === "running") continue;
      if (s === "failed") {
        // Un plan raté est retourné jusqu'à deux fois, pour que la visite garde sa durée.
        c.tries = (c.tries ?? 0) + 1;
        c.interaction = undefined;
        if (c.tries > 2) c.failed = "tournage interrompu";
        continue;
      }
      const bytes = await mediaBytes(key, it, "video");
      c.file = await saveFile(job.id, bytes, `${String(i + 1).padStart(2, "0")}-${slugName(plan.views[i].label)}.mp4`, "video/mp4", 10 + i);
    }
    const pending = clips.some((c) => !c.file && !c.failed);
    if (pending) return "clips";
    if (!clips.some((c) => c.file)) throw new GeminiError("Aucun plan filmé n'a abouti.", false);
    return "assemble";
  }

  if (step === "assemble") {
    state.assembled = await assemble(job.id, (state.clips ?? []).map((c) => c.file).filter((x): x is string => !!x));
    return "done";
  }
  return "done";
}

function slugName(label: string): string {
  return label.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30) || "vue";
}

/** Monte les plans filmés en une seule vidéo quand ffmpeg est présent (serveur). Sinon, les plans sont livrés séparément. */
async function assemble(jobId: string, fileIds: string[]): Promise<boolean> {
  if (fileIds.length < 2) return false;
  const { spawn } = await import("node:child_process");
  const run = (args: string[]) =>
    new Promise<boolean>((resolve) => {
      try {
        const p = spawn("ffmpeg", args, { stdio: "ignore" });
        p.on("error", () => resolve(false));
        p.on("close", (code) => resolve(code === 0));
      } catch {
        resolve(false);
      }
    });
  if (!(await run(["-version"]))) return false;
  const { mkdtemp, writeFile, readFile, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const dir = await mkdtemp(join(tmpdir(), "visite-"));
  try {
    const list: string[] = [];
    for (const [i, id] of fileIds.entries()) {
      const f = await one<{ storage_path: string }>`select storage_path from creation_files where id = ${id}`;
      const b = f ? await readStoredBytes(f.storage_path, MEDIA_MAX_BYTES) : null;
      if (!b) continue;
      const p = join(dir, `c${i}.mp4`);
      await writeFile(p, b);
      list.push(`file '${p}'`);
    }
    if (list.length < 2) return false;
    await writeFile(join(dir, "list.txt"), list.join("\n"));
    const out = join(dir, "visite.mp4");
    const common = ["-y", "-f", "concat", "-safe", "0", "-i", join(dir, "list.txt"), "-vf", "scale=1280:720,fps=24", "-c:v", "libx264", "-crf", "25", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-movflags", "+faststart"];
    const ok = (await run([...common, "-c:a", "aac", "-b:a", "96k", out])) || (await run([...common, "-an", out]));
    if (!ok) return false;
    await saveFile(jobId, new Uint8Array(await readFile(out)), "visite-complete.mp4", "video/mp4", 0);
    return true;
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

async function finish(ctx: Ctx, state: JobState): Promise<void> {
  await q`update creation_jobs set status = 'done', finished_at = now(), error = null where id = ${ctx.job.id}`;
  if (state.notified) return;
  state.notified = true;
  await q`update creation_jobs set state = ${JSON.stringify(state)}::jsonb where id = ${ctx.job.id}`;
  const o = await one<{ reference: string; buyer_email: string; buyer_name: string | null; title: string }>`
    select o.reference, o.buyer_email, o.buyer_name, p.title from orders o join products p on p.id = o.product_id where o.id = ${ctx.job.order_id}`;
  if (!o) return;
  await sendMail({
    to: o.buyer_email,
    subject: `C'est prêt : ${o.title}`,
    text: `Bonjour${o.buyer_name ? " " + o.buyer_name : ""},\n\nTa commande « ${o.title} » est prête.\n\nTélécharge-la ici : ${siteUrl()}/merci/${o.reference}\n\nTu la retrouves aussi dans ton espace acheteur (${siteUrl()}/mes-achats), avec cette adresse e-mail.`,
  }).catch((e) => console.error("[creation] e-mail", e));
}

async function warnFailure(job: JobRow, message: string): Promise<void> {
  const o = await one<{ reference: string; buyer_email: string; buyer_name: string | null; title: string; creator_id: string }>`
    select o.reference, o.buyer_email, o.buyer_name, p.title, o.creator_id from orders o join products p on p.id = o.product_id where o.id = ${job.order_id}`;
  if (!o) return;
  await Promise.allSettled([
    sendMail({
      to: o.buyer_email,
      subject: `Ta commande prend un peu plus de temps : ${o.title}`,
      text: `Bonjour${o.buyer_name ? " " + o.buyer_name : ""},\n\nLa création automatique de « ${o.title} » n'a pas abouti. Le créateur est prévenu et va te la livrer lui-même.\n\nTon reçu et ta page d'accès : ${siteUrl()}/merci/${o.reference}`,
    }),
    notifyCreator(
      o.creator_id,
      "creation_failed",
      `À livrer à la main : ${o.title}`,
      `La création automatique a échoué pour la commande ${o.reference} (${o.buyer_email}).\nRaison : ${message}\nDans ton tableau de bord, Commandes sur mesure : télécharge le plan de l'acheteur, puis relance ou marque la commande comme livrée.`,
    ),
  ]);
}

// --- Fichiers livrés ----------------------------------------------------------------------------------------------

interface CreationClaims extends TokenPayload {
  c: string; // fichier créé
}

export async function creationLink(fileId: string, ttlHours = 72): Promise<string> {
  const token = await signToken({ exp: Math.floor(Date.now() / 1000) + ttlHours * 3600, c: fileId }, env("DOWNLOAD_TOKEN_SECRET"));
  return `${siteUrl()}/api/creation/${token}`;
}

export async function readCreationToken(token: string): Promise<CreationClaims | null> {
  const claims = await verifyToken<CreationClaims>(token, env("DOWNLOAD_TOKEN_SECRET"));
  return claims && typeof claims.c === "string" ? claims : null;
}

export interface CreationView {
  jobId: string;
  status: "queued" | "running" | "done" | "failed" | "delivered";
  step: string;
  error: string | null;
  startedAt: string;
  kind: "visit_video" | "images";
  manualLink: string | null;
  files: { id: string; filename: string; mime: string; size: number; url: string }[];
}

/** Ce que voit l'acheteur sur sa page d'accès. Le message d'erreur technique reste pour le créateur. */
export async function creationForOrder(orderId: string): Promise<CreationView | null> {
  const job = await one<{ id: string; status: CreationView["status"]; step: string; created_at: Date | string; state: JobState; creation: unknown }>`
    select j.id, j.status, j.step, j.created_at, j.state, p.creation from creation_jobs j join products p on p.id = j.product_id where j.order_id = ${orderId}`;
  if (!job) return null;
  const rows = await q<{ id: string; filename: string; mime: string; size_bytes: string | number | null; position: number }>`
    select id, filename, mime, size_bytes, position from creation_files where job_id = ${job.id} order by position, created_at`;
  const ready = job.status === "done" || job.status === "delivered";
  const files = ready ? await Promise.all(rows.map(async (r) => ({ id: r.id, filename: r.filename, mime: r.mime, size: Number(r.size_bytes ?? 0), url: await creationLink(r.id) }))) : [];
  return {
    jobId: job.id,
    status: job.status,
    step: job.step,
    error: null,
    startedAt: new Date(job.created_at).toISOString(),
    kind: parseCreation(job.creation)?.kind ?? "visit_video",
    manualLink: job.status === "delivered" ? job.state?.manualLink ?? null : null,
    files,
  };
}
