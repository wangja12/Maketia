import "server-only";
import { env } from "../env.ts";
import { signMuxToken } from "../core/mux-jwt.ts";

const API = "https://api.mux.com";

function auth(): string {
  return "Basic " + btoa(`${env("MUX_TOKEN_ID")}:${env("MUX_TOKEN_SECRET")}`);
}

/** Crée une URL d'envoi directe : le navigateur du créateur envoie la vidéo à Mux sans passer par notre serveur. */
export async function createDirectUpload(lessonId: string, corsOrigin: string): Promise<{ id: string; url: string }> {
  const res = await fetch(`${API}/video/v1/uploads`, {
    method: "POST",
    headers: { Authorization: auth(), "Content-Type": "application/json" },
    body: JSON.stringify({
      cors_origin: corsOrigin,
      new_asset_settings: { playback_policy: ["signed"], passthrough: lessonId, video_quality: "basic" },
    }),
    cache: "no-store",
  });
  const json = (await res.json()) as { data?: { id: string; url: string }; error?: { messages?: string[] } };
  if (!res.ok || !json.data) throw new Error(`Mux : ${json.error?.messages?.join(", ") ?? res.statusText}`);
  return { id: json.data.id, url: json.data.url };
}

export async function playbackTokens(playbackId: string) {
  const base = { playbackId, keyId: env("MUX_SIGNING_KEY_ID"), privateKey: env("MUX_SIGNING_PRIVATE_KEY"), expiresInSeconds: 4 * 3600 };
  const [playback, thumbnail, storyboard] = await Promise.all([
    signMuxToken({ ...base, audience: "v" }),
    signMuxToken({ ...base, audience: "t" }),
    signMuxToken({ ...base, audience: "s" }),
  ]);
  return { playback, thumbnail, storyboard };
}

/** Ajoute une piste de sous-titres à une vidéo : Mux télécharge le fichier à l'adresse donnée et l'héberge. */
export async function addSubtitleTrack(assetId: string, p: { url: string; languageCode: string; name: string; passthrough: string }): Promise<string> {
  const res = await fetch(`${API}/video/v1/assets/${encodeURIComponent(assetId)}/tracks`, {
    method: "POST",
    headers: { Authorization: auth(), "Content-Type": "application/json" },
    body: JSON.stringify({
      url: p.url,
      type: "text",
      text_type: "subtitles",
      language_code: p.languageCode,
      name: p.name,
      closed_captions: false,
      passthrough: p.passthrough,
    }),
    cache: "no-store",
  });
  const json = (await res.json()) as { data?: { id: string }; error?: { messages?: string[] } };
  if (!res.ok || !json.data) throw new Error(`Mux : ${json.error?.messages?.join(", ") ?? res.statusText}`);
  return json.data.id;
}

export async function deleteTrack(assetId: string, trackId: string): Promise<void> {
  const res = await fetch(`${API}/video/v1/assets/${encodeURIComponent(assetId)}/tracks/${encodeURIComponent(trackId)}`, {
    method: "DELETE",
    headers: { Authorization: auth() },
    cache: "no-store",
  });
  if (!res.ok && res.status !== 404) throw new Error(`Mux : ${res.statusText}`);
}
