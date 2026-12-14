"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth/index.ts";
import { q } from "@/lib/db/index.ts";
import { env } from "@/lib/env.ts";
import { encryptSecret } from "@/lib/core/cryptobox.ts";
import { cleanId, isGoogleAdsConversion, isGoogleTagId, isMetaPixelId, isTikTokPixelId } from "@/lib/core/adtracking.ts";

export type TrackingResult = { ok: true; message: string } | { ok: false; error: string };

const tokenOk = (v: string) => /^[A-Za-z0-9_\-.|]{20,600}$/.test(v);

/** Pixels du créateur (Meta, TikTok, Google) et jetons d'envoi côté serveur, gardés chiffrés et jamais réaffichés. */
export async function saveTracking(_prev: TrackingResult | null, fd: FormData): Promise<TrackingResult> {
  const user = await currentUser();
  if (!user) return redirect("/connexion");
  const meta = cleanId(fd.get("meta_pixel_id"), isMetaPixelId);
  const tiktok = cleanId(fd.get("tiktok_pixel_id"), isTikTokPixelId, true);
  const google = cleanId(fd.get("google_tag_id"), isGoogleTagId, true);
  const ads = cleanId(fd.get("google_ads_conversion"), isGoogleAdsConversion);
  if (meta === false) return { ok: false, error: "L'identifiant du pixel Meta est une suite de chiffres (Gestionnaire d'événements)." };
  if (tiktok === false) return { ok: false, error: "Le code du pixel TikTok est fait de lettres majuscules et de chiffres." };
  if (google === false) return { ok: false, error: "L'identifiant Google commence par G- (Analytics) ou AW- (Google Ads)." };
  if (ads === false) return { ok: false, error: "La conversion Google Ads a la forme AW-123456789/AbCdEf." };

  const metaToken = String(fd.get("meta_capi_token") ?? "").trim();
  const ttToken = String(fd.get("tiktok_token") ?? "").trim();
  if (metaToken && !tokenOk(metaToken)) return { ok: false, error: "Le jeton Meta ne ressemble pas à un jeton d'accès de l'API Conversions." };
  if (ttToken && !tokenOk(ttToken)) return { ok: false, error: "Le jeton TikTok ne ressemble pas à un jeton de l'API Events." };
  const key = env("ENCRYPTION_KEY");
  const metaEnc = metaToken ? await encryptSecret(metaToken, key) : null;
  const ttEnc = ttToken ? await encryptSecret(ttToken, key) : null;
  const dropMeta = fd.get("drop_meta_token") === "on" || !meta;
  const dropTt = fd.get("drop_tiktok_token") === "on" || !tiktok;

  await q`
    update profiles set
      meta_pixel_id = ${meta}, tiktok_pixel_id = ${tiktok}, google_tag_id = ${google}, google_ads_conversion = ${ads},
      meta_capi_token_enc = case when ${dropMeta} then null when ${metaEnc}::text is not null then ${metaEnc} else meta_capi_token_enc end,
      tiktok_token_enc = case when ${dropTt} then null when ${ttEnc}::text is not null then ${ttEnc} else tiktok_token_enc end
    where id = ${user.id}`;
  revalidatePath("/tableau-de-bord/reglages");
  return { ok: true, message: "Enregistré. Tes pixels se chargent sur tes pages pour les visiteurs qui acceptent le bandeau." };
}
