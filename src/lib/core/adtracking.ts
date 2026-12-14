// Suivi publicitaire (Meta, TikTok, Google) : règles pures, testées dans tests/adtracking.test.ts.
// Les identifiants de pixel sont publics ; les jetons d'envoi côté serveur restent sur le serveur.
// Rien ne part sans l'accord du visiteur (bandeau « Accepter ») : le contexte n'est gardé que dans ce cas.

export interface AdIds {
  meta: string[];
  tiktok: string[];
  google: string[];
  /** Conversions Google Ads : « AW-123456789/AbC_dEf ». */
  googleAds: string[];
}

export const isMetaPixelId = (v: unknown): v is string => typeof v === "string" && /^\d{8,20}$/.test(v);
export const isTikTokPixelId = (v: unknown): v is string => typeof v === "string" && /^[A-Z0-9]{12,32}$/.test(v);
export const isGoogleTagId = (v: unknown): v is string => typeof v === "string" && /^(G|AW|GT|DC)-[A-Z0-9]{4,20}$/.test(v);
export const isGoogleAdsConversion = (v: unknown): v is string => typeof v === "string" && /^AW-\d{6,15}\/[A-Za-z0-9_-]{4,40}$/.test(v);

/** Nettoie une saisie : espaces retirés ; renvoie null si vide, ou false si invalide. */
export function cleanId(raw: unknown, check: (v: unknown) => boolean, upper = false): string | null | false {
  let v = String(raw ?? "").trim().replace(/\s+/g, "");
  if (upper) v = v.toUpperCase();
  if (!v) return null;
  return check(v) ? v : false;
}

/** Contexte publicitaire gardé avec la commande, seulement si le visiteur a accepté. */
export interface AdContext {
  fbp?: string;
  fbc?: string;
  ttp?: string;
  ttclid?: string;
  gclid?: string;
  gaClientId?: string;
  url?: string;
  ip?: string;
  ua?: string;
  vid?: string;
}

const tok = (v: unknown, max = 300) => (typeof v === "string" && v.length > 0 && v.length <= max && /^[\w.\-:/?=&%~+]+$/.test(v) ? v : undefined);

/** Lit le contexte envoyé par le navigateur ; null si le visiteur n'a pas accepté. */
export function parseAdContext(raw: unknown, extra: { ip?: string; ua?: string; vid?: string | null }): AdContext | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (r.consent !== true) return null;
  const ctx: AdContext = {
    fbp: tok(r.fbp),
    fbc: tok(r.fbc),
    ttp: tok(r.ttp),
    ttclid: tok(r.ttclid),
    gclid: tok(r.gclid),
    gaClientId: typeof r.gaClientId === "string" && /^\d{5,12}\.\d{5,12}$/.test(r.gaClientId) ? r.gaClientId : undefined,
    url: typeof r.url === "string" && /^https:\/\/[^\s]{1,500}$/.test(r.url) ? r.url : undefined,
    ip: extra.ip && extra.ip !== "inconnue" ? extra.ip.slice(0, 64) : undefined,
    ua: extra.ua ? extra.ua.slice(0, 400) : undefined,
    vid: extra.vid ? extra.vid.slice(0, 64) : undefined,
  };
  for (const k of Object.keys(ctx) as (keyof AdContext)[]) if (ctx[k] === undefined) delete ctx[k];
  return ctx;
}

/** Cookie _fbc fabriqué à partir du fbclid de l'annonce, quand le pixel ne l'a pas encore posé. */
export function fbcFromClickId(fbclid: string | null, now = Date.now()): string | null {
  return fbclid && /^[\w-]{10,500}$/.test(fbclid) ? `fb.1.${now}.${fbclid}` : null;
}

export async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

export const normEmail = (e: string) => e.trim().toLowerCase();
/** Téléphone en chiffres avec l'indicatif, sans « + » (format demandé par Meta et TikTok avant hachage). */
export function normPhoneDigits(p: string | null | undefined): string | null {
  if (!p) return null;
  let d = p.replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.length === 10 && d.startsWith("0")) d = `225${d}`;
  return d.length >= 8 && d.length <= 15 ? d : null;
}

export interface Conversion {
  eventId: string;
  eventTime: number; // secondes
  valueXof: number;
  productId: string;
  productName: string;
  email: string;
  phone: string | null;
  ctx: AdContext;
}

export async function metaEvent(c: Conversion) {
  const ph = normPhoneDigits(c.phone);
  return {
    event_name: "Purchase",
    event_time: c.eventTime,
    event_id: c.eventId,
    action_source: "website",
    ...(c.ctx.url ? { event_source_url: c.ctx.url } : {}),
    user_data: {
      em: [await sha256Hex(normEmail(c.email))],
      ...(ph ? { ph: [await sha256Hex(ph)] } : {}),
      ...(c.ctx.vid ? { external_id: [await sha256Hex(c.ctx.vid)] } : {}),
      ...(c.ctx.fbp ? { fbp: c.ctx.fbp } : {}),
      ...(c.ctx.fbc ? { fbc: c.ctx.fbc } : {}),
      ...(c.ctx.ip ? { client_ip_address: c.ctx.ip } : {}),
      ...(c.ctx.ua ? { client_user_agent: c.ctx.ua } : {}),
      country: [await sha256Hex("ci")],
    },
    custom_data: {
      currency: "XOF",
      value: c.valueXof,
      content_ids: [c.productId],
      content_type: "product",
      content_name: c.productName,
      order_id: c.eventId,
    },
  };
}

export async function tiktokEvent(c: Conversion) {
  const ph = normPhoneDigits(c.phone);
  return {
    event: "Purchase",
    event_time: c.eventTime,
    event_id: c.eventId,
    user: {
      email: await sha256Hex(normEmail(c.email)),
      ...(ph ? { phone: await sha256Hex(`+${ph}`) } : {}),
      ...(c.ctx.vid ? { external_id: await sha256Hex(c.ctx.vid) } : {}),
      ...(c.ctx.ttp ? { ttp: c.ctx.ttp } : {}),
      ...(c.ctx.ttclid ? { ttclid: c.ctx.ttclid } : {}),
      ...(c.ctx.ip ? { ip: c.ctx.ip } : {}),
      ...(c.ctx.ua ? { user_agent: c.ctx.ua } : {}),
    },
    properties: {
      currency: "XOF",
      value: c.valueXof,
      content_type: "product",
      order_id: c.eventId,
      contents: [{ content_id: c.productId, content_name: c.productName, price: c.valueXof, quantity: 1 }],
    },
    ...(c.ctx.url ? { page: { url: c.ctx.url } } : {}),
  };
}

export function ga4Event(c: Conversion) {
  if (!c.ctx.gaClientId) return null;
  return {
    client_id: c.ctx.gaClientId,
    events: [
      {
        name: "purchase",
        params: {
          currency: "XOF",
          value: c.valueXof,
          transaction_id: c.eventId,
          items: [{ item_id: c.productId, item_name: c.productName, price: c.valueXof, quantity: 1 }],
        },
      },
    ],
  };
}
