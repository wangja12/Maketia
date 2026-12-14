import "server-only";
import { one, q } from "../db/index.ts";
import { env, envOptional } from "../env.ts";
import { decryptSecret } from "../core/cryptobox.ts";
import {
  ga4Event,
  isGoogleAdsConversion,
  isGoogleTagId,
  isMetaPixelId,
  isTikTokPixelId,
  metaEvent,
  tiktokEvent,
  type AdContext,
  type AdIds,
  type Conversion,
} from "../core/adtracking.ts";

/** Pixels de Maketia (sur tout le site). Les identifiants mal formés sont ignorés. */
export function platformAdIds(): AdIds {
  const meta = envOptional("META_PIXEL_ID");
  const tiktok = envOptional("TIKTOK_PIXEL_ID");
  const google = [envOptional("GOOGLE_TAG_ID"), envOptional("GA4_MEASUREMENT_ID")].filter(isGoogleTagId);
  const ads = envOptional("GOOGLE_ADS_CONVERSION");
  return {
    meta: isMetaPixelId(meta) ? [meta] : [],
    tiktok: isTikTokPixelId(tiktok) ? [tiktok] : [],
    google: [...new Set(google)],
    googleAds: isGoogleAdsConversion(ads) ? [ads] : [],
  };
}

/** Pixels du créateur, chargés seulement sur ses pages de vente et ses pages de remerciement. */
export async function creatorAdIds(creatorId: string): Promise<AdIds> {
  const p = await one<{ meta_pixel_id: string | null; tiktok_pixel_id: string | null; google_tag_id: string | null; google_ads_conversion: string | null }>`
    select meta_pixel_id, tiktok_pixel_id, google_tag_id, google_ads_conversion from profiles where id = ${creatorId}`;
  return {
    meta: isMetaPixelId(p?.meta_pixel_id) ? [p!.meta_pixel_id!] : [],
    tiktok: isTikTokPixelId(p?.tiktok_pixel_id) ? [p!.tiktok_pixel_id!] : [],
    google: isGoogleTagId(p?.google_tag_id) ? [p!.google_tag_id!] : [],
    googleAds: isGoogleAdsConversion(p?.google_ads_conversion) ? [p!.google_ads_conversion!] : [],
  };
}

export function mergeAdIds(...all: AdIds[]): AdIds {
  const u = (k: keyof AdIds) => [...new Set(all.flatMap((a) => a[k]))];
  return { meta: u("meta"), tiktok: u("tiktok"), google: u("google"), googleAds: u("googleAds") };
}

async function postJson(url: string, body: unknown, headers: Record<string, string> = {}): Promise<void> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`${new URL(url).host} ${res.status} ${(await res.text()).slice(0, 300)}`);
}

async function sendMeta(pixelId: string, token: string, event: unknown): Promise<void> {
  const version = envOptional("META_GRAPH_VERSION") ?? "v26.0";
  const test = envOptional("META_TEST_EVENT_CODE");
  await postJson(`https://graph.facebook.com/${version}/${pixelId}/events?access_token=${encodeURIComponent(token)}`, {
    data: [event],
    ...(test ? { test_event_code: test } : {}),
  });
}

async function sendTikTok(pixelId: string, token: string, event: unknown): Promise<void> {
  const test = envOptional("TIKTOK_TEST_EVENT_CODE");
  await postJson(
    "https://business-api.tiktok.com/open_api/v1.3/event/track/",
    { event_source: "web", event_source_id: pixelId, data: [event], ...(test ? { test_event_code: test } : {}) },
    { "Access-Token": token },
  );
}

/**
 * Envoie l'achat aux régies côté serveur (Meta, TikTok, Google Analytics), pour Maketia et pour le créateur,
 * avec le même identifiant que le pixel du navigateur pour éviter les doublons.
 * Seulement si l'acheteur avait accepté le bandeau ; le contexte (IP, navigateur) est effacé ensuite.
 */
export async function sendServerConversions(orderId: string): Promise<void> {
  const o = await one<{
    reference: string;
    amount_xof: number;
    paid_at: string | Date | null;
    buyer_email: string;
    buyer_phone: string | null;
    product_id: string;
    title: string;
    creator_id: string;
    ad_context: AdContext | null;
    parent_context: AdContext | null;
    ads_sent_at: string | Date | null;
    meta_pixel_id: string | null;
    meta_capi_token_enc: string | null;
    tiktok_pixel_id: string | null;
    tiktok_token_enc: string | null;
  }>`
    select o.reference, o.amount_xof, o.paid_at, o.buyer_email, o.buyer_phone, o.product_id, p.title, o.creator_id,
           o.ad_context, po.ad_context as parent_context, o.ads_sent_at,
           c.meta_pixel_id, c.meta_capi_token_enc, c.tiktok_pixel_id, c.tiktok_token_enc
    from orders o join products p on p.id = o.product_id join profiles c on c.id = o.creator_id
    left join orders po on po.id = o.parent_order_id
    where o.id = ${orderId} and o.status = 'paid'`;
  if (!o || o.ads_sent_at) return;
  const ctx = o.ad_context ?? o.parent_context;
  if (!ctx) return; // pas d'accord du visiteur : rien n'est envoyé
  const conv: Conversion = {
    eventId: o.reference,
    eventTime: Math.floor(new Date(o.paid_at ?? Date.now()).getTime() / 1000),
    valueXof: o.amount_xof,
    productId: o.product_id,
    productName: o.title,
    email: o.buyer_email,
    phone: o.buyer_phone,
    ctx,
  };
  const jobs: Promise<void>[] = [];
  const platform = platformAdIds();
  const metaToken = envOptional("META_CAPI_TOKEN");
  const ttToken = envOptional("TIKTOK_EVENTS_TOKEN");
  const mEvent = await metaEvent(conv);
  const tEvent = await tiktokEvent(conv);
  if (platform.meta[0] && metaToken) jobs.push(sendMeta(platform.meta[0], metaToken, mEvent));
  if (platform.tiktok[0] && ttToken) jobs.push(sendTikTok(platform.tiktok[0], ttToken, tEvent));
  const ga = ga4Event(conv);
  const gaId = envOptional("GA4_MEASUREMENT_ID");
  const gaSecret = envOptional("GA4_API_SECRET");
  if (ga && gaId && gaSecret && isGoogleTagId(gaId)) {
    jobs.push(postJson(`https://www.google-analytics.com/mp/collect?measurement_id=${gaId}&api_secret=${encodeURIComponent(gaSecret)}`, ga));
  }
  // Pixels du créateur, s'il a donné un jeton d'envoi côté serveur.
  const key = envOptional("ENCRYPTION_KEY");
  if (key && isMetaPixelId(o.meta_pixel_id) && o.meta_capi_token_enc && !platform.meta.includes(o.meta_pixel_id)) {
    jobs.push(decryptSecret(o.meta_capi_token_enc, env("ENCRYPTION_KEY")).then((t) => sendMeta(o.meta_pixel_id!, t, mEvent)));
  }
  if (key && isTikTokPixelId(o.tiktok_pixel_id) && o.tiktok_token_enc && !platform.tiktok.includes(o.tiktok_pixel_id)) {
    jobs.push(decryptSecret(o.tiktok_token_enc, env("ENCRYPTION_KEY")).then((t) => sendTikTok(o.tiktok_pixel_id!, t, tEvent)));
  }
  const results = await Promise.allSettled(jobs);
  for (const r of results) if (r.status === "rejected") console.error("[ads]", r.reason instanceof Error ? r.reason.message : r.reason);
  // On efface l'adresse IP et le navigateur : ils ne servaient qu'à cet envoi.
  await q`
    update orders set ads_sent_at = now(),
      ad_context = case when ad_context is null then null else ad_context - 'ip' - 'ua' end
    where id = ${orderId}`;
}
