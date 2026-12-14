"use client";
// Pixels publicitaires (Meta, TikTok, Google). Ils ne se chargent qu'après « Accepter » dans le bandeau.
// Les identifiants arrivent déjà vérifiés par le serveur ; les scripts sont créés ici, sans code collé dans la page.

import { useEffect } from "react";
import type { AdIds } from "@/lib/core/adtracking.ts";
import { fbcFromClickId } from "@/lib/core/adtracking.ts";
import { readConsent } from "./ConsentBanner.tsx";

type Fn = ((...a: unknown[]) => void) & { queue?: unknown[]; callMethod?: (...a: unknown[]) => void; loaded?: boolean; version?: string; push?: unknown };
type W = Window & {
  fbq?: Fn;
  _fbq?: Fn;
  ttq?: Record<string, unknown> & { load?: (id: string) => void; page?: () => void; track?: (e: string, p?: unknown, o?: unknown) => void };
  TiktokAnalyticsObject?: string;
  dataLayer?: unknown[];
  gtag?: (...a: unknown[]) => void;
  __mkAds?: { meta: Set<string>; tiktok: Set<string>; google: Set<string>; googleAds: Set<string>; queue: [string, Record<string, unknown>, string | undefined][]; on: boolean };
};

function state() {
  const w = window as W;
  w.__mkAds ??= { meta: new Set(), tiktok: new Set(), google: new Set(), googleAds: new Set(), queue: [], on: false };
  return w.__mkAds;
}

function addScript(src: string) {
  if (document.querySelector(`script[src="${src}"]`)) return;
  const s = document.createElement("script");
  s.async = true;
  s.src = src;
  document.head.appendChild(s);
}

function initMeta(id: string) {
  const w = window as W;
  if (!w.fbq) {
    const f = function (...a: unknown[]) {
      if (f.callMethod) f.callMethod(...a);
      else f.queue!.push(a);
    } as Fn;
    f.queue = [];
    f.loaded = true;
    f.version = "2.0";
    f.push = f;
    w.fbq = f;
    w._fbq = f;
    addScript("https://connect.facebook.net/en_US/fbevents.js");
  }
  w.fbq!("init", id);
  w.fbq!("trackSingle", id, "PageView");
}

function initTikTok(id: string) {
  // Transcription du code d'installation officiel du pixel TikTok.
  const w = window as unknown as { ttq?: unknown; TiktokAnalyticsObject?: string };
  if (!w.ttq) {
    w.TiktokAnalyticsObject = "ttq";
    type Q = unknown[] & Record<string, unknown>;
    const ttq = [] as unknown as Q;
    w.ttq = ttq;
    const methods = ["page", "track", "identify", "instances", "debug", "on", "off", "once", "ready", "alias", "group", "enableCookie", "disableCookie", "holdConsent", "revokeConsent", "grantConsent"];
    ttq.methods = methods;
    const setAndDefer = (t: Q, e: string) => {
      t[e] = function (...args: unknown[]) {
        t.push([e, ...args]);
      };
    };
    ttq.setAndDefer = setAndDefer;
    for (const m of methods) setAndDefer(ttq, m);
    ttq.instance = (t: string) => {
      const e = ((ttq._i as Record<string, Q>)[t] ?? []) as Q;
      for (const m of methods) setAndDefer(e, m);
      return e;
    };
    ttq.load = (e: string, n?: Record<string, unknown>) => {
      const r = "https://analytics.tiktok.com/i18n/pixel/events.js";
      ttq._i = (ttq._i as Record<string, unknown>) ?? {};
      const inst = [] as unknown as Q;
      inst._u = r;
      (ttq._i as Record<string, unknown>)[e] = inst;
      ttq._t = (ttq._t as Record<string, number>) ?? {};
      (ttq._t as Record<string, number>)[e] = Date.now();
      ttq._o = (ttq._o as Record<string, unknown>) ?? {};
      (ttq._o as Record<string, unknown>)[e] = n ?? {};
      addScript(`${r}?sdkid=${encodeURIComponent(e)}&lib=ttq`);
    };
  }
  const t = w.ttq as { load: (id: string) => void; page: () => void };
  t.load(id);
  t.page();
}

function initGoogle(id: string) {
  const w = window as W;
  if (!w.gtag) {
    w.dataLayer = w.dataLayer ?? [];
    w.gtag = function (...a: unknown[]) {
      // gtag attend l'objet « arguments » lui-même.
      // eslint-disable-next-line prefer-rest-params
      w.dataLayer!.push(arguments);
      void a;
    };
    w.gtag("js", new Date());
    addScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`);
  }
  w.gtag("config", id);
}

/** Garde les identifiants de clic des annonces (fbclid, ttclid, gclid) pour les retrouver au paiement. */
function keepClickIds() {
  try {
    const p = new URLSearchParams(window.location.search);
    const fbc = fbcFromClickId(p.get("fbclid"));
    if (fbc) localStorage.setItem("mk_fbc", fbc);
    const tt = p.get("ttclid");
    if (tt && /^[\w.-]{5,300}$/.test(tt)) localStorage.setItem("mk_ttclid", tt);
    const g = p.get("gclid");
    if (g && /^[\w-]{5,300}$/.test(g)) localStorage.setItem("mk_gclid", g);
  } catch {}
}

function activate(ids: AdIds) {
  const s = state();
  s.on = true;
  for (const id of ids.meta) if (!s.meta.has(id)) { s.meta.add(id); initMeta(id); }
  for (const id of ids.tiktok) if (!s.tiktok.has(id)) { s.tiktok.add(id); initTikTok(id); }
  for (const id of ids.google) if (!s.google.has(id)) { s.google.add(id); initGoogle(id); }
  for (const id of ids.googleAds) {
    if (!s.googleAds.has(id)) {
      s.googleAds.add(id);
      const base = id.split("/")[0];
      if (!s.google.has(base)) { s.google.add(base); initGoogle(base); }
    }
  }
  const pending = s.queue.splice(0);
  for (const [name, params, eventId] of pending) fire(name, params, eventId);
}

/** Pixels de la page. Plusieurs blocs peuvent s'additionner (Maketia sur tout le site, le créateur sur ses pages). */
export function AdPixels({ ids }: { ids: AdIds }) {
  const key = JSON.stringify(ids);
  useEffect(() => {
    const parsed = JSON.parse(key) as AdIds;
    if (!parsed.meta.length && !parsed.tiktok.length && !parsed.google.length && !parsed.googleAds.length) return;
    if (readConsent() === "all") {
      keepClickIds();
      activate(parsed);
    }
    const onConsent = (e: Event) => {
      if ((e as CustomEvent).detail === "all") {
        keepClickIds();
        activate(parsed);
      }
    };
    window.addEventListener("mk:consent", onConsent);
    return () => window.removeEventListener("mk:consent", onConsent);
  }, [key]);
  return null;
}

const META: Record<string, string> = { view: "ViewContent", checkout: "InitiateCheckout", purchase: "Purchase" };
const TIKTOK: Record<string, string> = { view: "ViewContent", checkout: "InitiateCheckout", purchase: "Purchase" };
const GOOGLE: Record<string, string> = { view: "view_item", checkout: "begin_checkout", purchase: "purchase" };

function fire(name: string, p: Record<string, unknown>, eventId?: string) {
  const w = window as W;
  const s = state();
  const value = Number(p.value ?? 0);
  const id = String(p.id ?? "");
  const title = String(p.title ?? "");
  if (w.fbq && s.meta.size) {
    w.fbq("track", META[name], { value, currency: "XOF", content_ids: [id], content_type: "product", content_name: title }, eventId ? { eventID: eventId } : undefined);
  }
  if (w.ttq?.track && s.tiktok.size) {
    w.ttq.track(TIKTOK[name], { value, currency: "XOF", content_type: "product", contents: [{ content_id: id, content_name: title, price: value, quantity: 1 }] }, eventId ? { event_id: eventId } : undefined);
  }
  if (w.gtag && s.google.size) {
    w.gtag("event", GOOGLE[name], { currency: "XOF", value, ...(eventId ? { transaction_id: eventId } : {}), items: [{ item_id: id, item_name: title, price: value, quantity: 1 }] });
    if (name === "purchase") for (const conv of s.googleAds) w.gtag("event", "conversion", { send_to: conv, value, currency: "XOF", transaction_id: eventId });
  }
}

/** Événement publicitaire : visite d'une page produit, début de paiement, achat. Rien sans accord du visiteur. */
export function adTrack(name: "view" | "checkout" | "purchase", params: { id: string; title: string; value: number }, eventId?: string) {
  if (readConsent() !== "all") return;
  const s = state();
  if (!s.on) {
    s.queue.push([name, params, eventId]);
    return;
  }
  fire(name, params, eventId);
}

function cookie(name: string): string | undefined {
  const m = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return m ? decodeURIComponent(m[1]) : undefined;
}

/** Ce que le serveur peut transmettre aux régies au moment de l'achat (seulement avec l'accord du visiteur). */
export function adContextForCheckout(): Record<string, unknown> {
  if (readConsent() !== "all") return { consent: false };
  let fbc = cookie("_fbc");
  let ttclid: string | undefined;
  let gclid: string | undefined;
  try {
    fbc = fbc ?? localStorage.getItem("mk_fbc") ?? undefined;
    ttclid = localStorage.getItem("mk_ttclid") ?? undefined;
    gclid = localStorage.getItem("mk_gclid") ?? undefined;
  } catch {}
  const ga = cookie("_ga")?.split(".").slice(-2).join(".");
  return { consent: true, fbp: cookie("_fbp"), fbc, ttp: cookie("_ttp"), ttclid, gclid, gaClientId: ga, url: window.location.href.split("#")[0] };
}

/** Achat sur la page de remerciement, une seule fois par commande (même identifiant que l'envoi serveur). */
export function PurchasePixel({ reference, id, title, value }: { reference: string; id: string; title: string; value: number }) {
  useEffect(() => {
    const k = `mk_px_${reference}`;
    try {
      if (localStorage.getItem(k)) return;
      if (readConsent() !== "all") return;
      localStorage.setItem(k, "1");
    } catch {
      return;
    }
    adTrack("purchase", { id, title, value }, reference);
  }, [reference, id, title, value]);
  return null;
}
