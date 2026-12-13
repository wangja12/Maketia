import { q } from "@/lib/db/index.ts";
import { verifyMuxSignature } from "@/lib/core/mux-webhook.ts";
import { env } from "@/lib/env.ts";
import { fail, json } from "@/lib/http.ts";

interface MuxEvent {
  type: string;
  data: {
    id: string;
    passthrough?: string;
    playback_ids?: { id: string; policy: string }[];
    duration?: number;
    upload_id?: string;
  };
}

export async function POST(req: Request) {
  const raw = await req.text();
  const ok = await verifyMuxSignature(raw, req.headers.get("mux-signature"), env("MUX_WEBHOOK_SECRET"));
  if (!ok) return fail("Signature invalide.", 401);
  const evt = JSON.parse(raw) as MuxEvent;
  const lessonId = evt.data.passthrough;

  // Pistes de sous-titres : leur « passthrough » est l'identifiant de la ligne lesson_subtitles.
  if (evt.type === "video.asset.track.ready" || evt.type === "video.asset.track.errored") {
    const status = evt.type.endsWith("ready") ? "ready" : "errored";
    await q`update lesson_subtitles set status = ${status} where mux_track_id = ${evt.data.id} or id::text = ${evt.data.passthrough ?? ""}`;
    return json({ ok: true });
  }

  if (evt.type === "video.asset.ready" && lessonId) {
    const playback = evt.data.playback_ids?.find((p) => p.policy === "signed") ?? evt.data.playback_ids?.[0];
    await q`
      update lessons set mux_asset_id = ${evt.data.id}, mux_playback_id = ${playback?.id ?? null},
        duration_seconds = ${evt.data.duration ? Math.round(evt.data.duration) : null}, video_status = 'ready'
      where id::text = ${lessonId}`;
  } else if (evt.type === "video.asset.errored" && lessonId) {
    await q`update lessons set video_status = 'errored' where id::text = ${lessonId}`;
  } else if (evt.type === "video.asset.created" && lessonId) {
    await q`update lessons set mux_asset_id = ${evt.data.id}, video_status = 'processing' where id::text = ${lessonId} and video_status <> 'ready'`;
  }
  return json({ ok: true });
}
