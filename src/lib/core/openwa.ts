// Envoi d'un message par une passerelle OpenWA hébergée par Maketia (tests/openwa.test.ts).
// OpenWA relie un numéro WhatsApp comme un téléphone de plus (comme WhatsApp Web) : ce n'est pas l'API officielle
// de Meta, et WhatsApp peut bloquer le numéro relié. On ne s'en sert donc que pour les alertes que le créateur a
// demandées sur son propre numéro, jamais pour écrire à des acheteurs.
import { waPhone } from "./whatsapp.ts";

export interface OpenWaConfig { url: string; apiKey: string; session: string }

/** Adresse de la passerelle, seulement en https (sinon la clé partirait en clair). */
export function openWaBase(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let u: URL;
  try { u = new URL(raw.trim()); } catch { return null; }
  if (u.protocol !== "https:" || u.username || u.password) return null;
  return u.origin + u.pathname.replace(/\/+$/, "");
}

export function openWaRequest(cfg: OpenWaConfig, phone: string, text: string): { url: string; init: RequestInit } | null {
  const base = openWaBase(cfg.url);
  const to = waPhone(phone);
  if (!base || !to || !cfg.apiKey || !/^[A-Za-z0-9_-]{1,64}$/.test(cfg.session)) return null;
  const path = base.endsWith("/api") ? base : `${base}/api`;
  return {
    url: `${path}/sessions/${encodeURIComponent(cfg.session)}/messages/send-text`,
    init: {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-API-Key": cfg.apiKey },
      body: JSON.stringify({ chatId: `${to}@c.us`, text: text.slice(0, 1500) }),
    },
  };
}
