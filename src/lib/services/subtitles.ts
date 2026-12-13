import "server-only";
// Sous-titres : enregistrement du fichier, adresse temporaire lisible par Mux, piste ajoutée à la vidéo.

import { one, q } from "../db/index.ts";
import { env, siteUrl } from "../env.ts";
import { signToken, verifyToken, type TokenPayload } from "../core/tokens.ts";
import { langName, subtitleProblem, toVtt } from "../core/subtitles.ts";
import { randomHex } from "../core/upload.ts";
import { storageDriver, storeBytes } from "../storage.ts";
import { addSubtitleTrack, deleteTrack } from "./mux.ts";

interface SubClaims extends TokenPayload {
  s: string; // chemin du fichier
}

/** Adresse que Mux peut lire pendant une heure. */
async function fetchableUrl(pathname: string): Promise<string> {
  const validUntil = Date.now() + 60 * 60_000;
  if (storageDriver() === "blob") {
    const { issueSignedToken, presignUrl } = await import("@vercel/blob");
    const signed = await issueSignedToken({ pathname, operations: ["get"], validUntil });
    const { presignedUrl } = await presignUrl(signed, { operation: "get", pathname, access: "private", validUntil });
    return presignedUrl;
  }
  const token = await signToken({ exp: Math.floor(validUntil / 1000), s: pathname } satisfies SubClaims, env("DOWNLOAD_TOKEN_SECRET"));
  return `${siteUrl()}/api/sous-titres/${token}`;
}

export async function readSubtitleToken(token: string): Promise<string | null> {
  const c = await verifyToken<SubClaims>(token, env("DOWNLOAD_TOKEN_SECRET"));
  return c && typeof c.s === "string" && /^produits\/[\w-]+\/[\w-]+\/sous-titres\/[\w-]+\.vtt$/.test(c.s) ? c.s : null;
}

/** Ajoute (ou remplace) les sous-titres d'une langue pour une leçon du créateur. */
export async function addSubtitles(p: { creatorId: string; lessonId: string; languageCode: string; raw: string; bytes: number }): Promise<void> {
  const name = langName(p.languageCode);
  if (!name) throw new Error("Langue inconnue.");
  const problem = subtitleProblem(p.raw, p.bytes);
  if (problem) throw new Error(problem);
  const lesson = await one<{ id: string; product_id: string; mux_asset_id: string | null; video_status: string }>`
    select l.id, l.product_id, l.mux_asset_id, l.video_status from lessons l join products pr on pr.id = l.product_id
    where l.id::text = ${p.lessonId} and pr.creator_id = ${p.creatorId}`;
  if (!lesson) throw new Error("Leçon introuvable.");
  if (lesson.video_status !== "ready" || !lesson.mux_asset_id) throw new Error("Ajoute les sous-titres une fois la vidéo prête.");

  await removeSubtitles(p.creatorId, lesson.id, p.languageCode);
  const path = `produits/${p.creatorId}/${lesson.product_id}/sous-titres/${randomHex()}-${p.languageCode}.vtt`;
  await storeBytes(path, new TextEncoder().encode(toVtt(p.raw)), "text/vtt; charset=utf-8");
  const row = await one<{ id: string }>`
    insert into lesson_subtitles (lesson_id, language_code, storage_path) values (${lesson.id}, ${p.languageCode}, ${path}) returning id`;
  try {
    const trackId = await addSubtitleTrack(lesson.mux_asset_id, { url: await fetchableUrl(path), languageCode: p.languageCode, name, passthrough: row!.id });
    await q`update lesson_subtitles set mux_track_id = ${trackId} where id = ${row!.id}`;
  } catch (e) {
    await q`update lesson_subtitles set status = 'errored' where id = ${row!.id}`;
    throw e;
  }
}

export async function removeSubtitles(creatorId: string, lessonId: string, languageCode: string): Promise<void> {
  const old = await one<{ id: string; mux_track_id: string | null; mux_asset_id: string | null }>`
    select s.id, s.mux_track_id, l.mux_asset_id from lesson_subtitles s
    join lessons l on l.id = s.lesson_id join products pr on pr.id = l.product_id
    where s.lesson_id::text = ${lessonId} and s.language_code = ${languageCode} and pr.creator_id = ${creatorId}`;
  if (!old) return;
  if (old.mux_track_id && old.mux_asset_id) {
    try {
      await deleteTrack(old.mux_asset_id, old.mux_track_id);
    } catch (e) {
      console.error("[sous-titres] suppression Mux", e);
    }
  }
  await q`delete from lesson_subtitles where id = ${old.id}`;
}
