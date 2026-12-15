import "server-only";
// Appels à la passerelle OpenWA de Maketia (OPENWA_URL en https, OPENWA_API_KEY avec le droit de créer des sessions).
// Chaque créateur y relie son propre numéro (une session par créateur) pour relancer ses acheteurs.
import { env, envOptional, siteUrl } from "../env.ts";
import { openWaBase } from "../core/openwa.ts";
import { waPhone } from "../core/whatsapp.ts";
import { webhookSecret } from "../core/wa-followup.ts";

export interface WaSession { id: string; name: string; status: string; phone: string | null; connectedAt: string | null }

export function openWaConfigured(): boolean {
  return !!(openWaBase(envOptional("OPENWA_URL")) && envOptional("OPENWA_API_KEY"));
}

function apiBase(): string {
  const base = openWaBase(envOptional("OPENWA_URL"));
  if (!base || !envOptional("OPENWA_API_KEY")) throw new Error("OpenWA n'est pas réglé.");
  return base.endsWith("/api") ? base : `${base}/api`;
}

async function call<T>(path: string, init: { method?: string; body?: unknown } = {}, timeoutMs = 10_000): Promise<T> {
  const res = await fetch(`${apiBase()}${path}`, {
    method: init.method ?? "GET",
    headers: { "Content-Type": "application/json", "X-API-Key": envOptional("OPENWA_API_KEY") ?? "" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`OpenWA ${res.status}`);
  const text = await res.text();
  return (text ? JSON.parse(text) : {}) as T;
}

function serverSecret(): string {
  return envOptional("OPENWA_WEBHOOK_SECRET") ?? env("DOWNLOAD_TOKEN_SECRET");
}

export function openWaWebhookSecret(sessionId: string): Promise<string> {
  return webhookSecret(serverSecret(), sessionId);
}

function asSession(s: { id: string; name: string; status: string; phone?: string | null; connectedAt?: string | null }): WaSession {
  return { id: s.id, name: s.name, status: s.status, phone: s.phone ?? null, connectedAt: s.connectedAt ?? null };
}

/** Crée la session du créateur, la démarre et branche le webhook signé (réponses STOP, état du numéro). */
export async function createCreatorSession(name: string): Promise<WaSession> {
  const created = asSession(await call<WaSession>("/sessions", { method: "POST", body: { name } }));
  await call(`/sessions/${encodeURIComponent(created.id)}/webhooks`, {
    method: "POST",
    body: {
      url: `${siteUrl()}/api/openwa/webhook`,
      events: ["message.received", "session.status", "session.authenticated", "session.disconnected"],
      secret: await openWaWebhookSecret(created.id),
    },
  });
  await call(`/sessions/${encodeURIComponent(created.id)}/start`, { method: "POST" }, 30_000).catch(() => {});
  return created;
}

export async function getSession(id: string): Promise<WaSession | null> {
  try {
    return asSession(await call<WaSession>(`/sessions/${encodeURIComponent(id)}`, {}, 6_000));
  } catch {
    return null;
  }
}

export async function startSession(id: string): Promise<void> {
  await call(`/sessions/${encodeURIComponent(id)}/start`, { method: "POST" }, 30_000);
}

export async function getQr(id: string): Promise<string | null> {
  try {
    const r = await call<{ qrCode?: string }>(`/sessions/${encodeURIComponent(id)}/qr`, {}, 8_000);
    return typeof r.qrCode === "string" && r.qrCode.startsWith("data:image/png;base64,") ? r.qrCode : null;
  } catch {
    return null;
  }
}

/** Délie le numéro (déconnecte l'appareil) puis supprime la session. */
export async function removeSession(id: string): Promise<void> {
  await call(`/sessions/${encodeURIComponent(id)}/logout`, { method: "POST" }).catch(() => {});
  await call(`/sessions/${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => {});
}

export async function sendFromSession(id: string, phone: string, text: string): Promise<void> {
  const to = waPhone(phone);
  if (!to) throw new Error("Numéro inutilisable.");
  await call(`/sessions/${encodeURIComponent(id)}/messages/send-text`, {
    method: "POST",
    body: { chatId: `${to}@c.us`, text: text.slice(0, 1500) },
  }, 20_000);
}
