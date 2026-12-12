import { adminClient } from "@/lib/supabase/admin.ts";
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
  const db = adminClient();
  const lessonId = evt.data.passthrough;

  if (evt.type === "video.asset.ready" && lessonId) {
    const playback = evt.data.playback_ids?.find((p) => p.policy === "signed") ?? evt.data.playback_ids?.[0];
    await db
      .from("lessons")
      .update({
        mux_asset_id: evt.data.id,
        mux_playback_id: playback?.id ?? null,
        duration_seconds: evt.data.duration ? Math.round(evt.data.duration) : null,
        video_status: "ready",
      })
      .eq("id", lessonId);
  } else if (evt.type === "video.asset.errored" && lessonId) {
    await db.from("lessons").update({ video_status: "errored" }).eq("id", lessonId);
  } else if (evt.type === "video.asset.created" && lessonId) {
    await db.from("lessons").update({ mux_asset_id: evt.data.id, video_status: "processing" }).eq("id", lessonId);
  }
  return json({ ok: true });
}
