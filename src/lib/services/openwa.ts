import "server-only";
// Appels à la passerelle OpenWA de Maketia. Son adresse et sa clé (admin) viennent de OPENWA_URL et OPENWA_API_KEY,
// ou, à défaut, de la commande d'installation qui relie le serveur tout seul (gardées chiffrées en base).
// Chaque créateur y relie son propre numéro (une session par créateur) pour relancer ses acheteurs.
import { env, envOptional, siteUrl } from "../env.ts";
import { one } from "../db/index.ts";
import { decryptSecret } from "../core/cryptobox.ts";
import { openWaBase } from "../core/openwa.ts";
import { waPhone } from "../core/whatsapp.ts";
import { webhookSecret } from "../core/wa-followup.ts";

export interface WaSession { id: string; name: string; status: string; phone: string | null; connectedAt: string | null }

interface Conf { base: string; apiKey: string }
let cached: { at: number; conf: Conf | null } | null = null;

async function conf(): Promise<Conf | null> {
  const envBase = openWaBase(envOptional("OPENWA_URL"));
  const envKey = envOptional("OPENWA_API_KEY");
  if (envBase && envKey) return { base: envBase, apiKey: envKey };
  if (cached && Date.now() - cached.at < 60_000) return cached.conf;
  let found: Conf | null = null;
  try {
    const row = await one<{ value_enc: string }>`select value_enc from platform_settings where key = 'openwa'`;
    const k = envOptional("ENCRYPTION_KEY");
    if (row && k) {
      const v = JSON.parse(await decryptSecret(row.value_enc, k)) as { url?: string; apiKey?: string };
      const base = openWaBase(v.url);
      if (base && v.apiKey) found = { base, apiKey: v.apiKey };
    }
  } catch (e) {
    console.error("[openwa] réglage", e);
  }
  cached = { at: Date.now(), conf: found };
  return found;
}

export function forgetOpenWaConfig(): void {
  cached = null;
}

export async function openWaConfigured(): Promise<boolean> {
  return (await conf()) !== null;
}

async function call<T>(path: string, init: { method?: string; body?: unknown } = {}, timeoutMs = 10_000): Promise<T> {
  const c = await conf();
  if (!c) throw new Error("OpenWA n'est pas réglé.");
  const api = c.base.endsWith("/api") ? c.base : `${c.base}/api`;
  const res = await fetch(`${api}${path}`, {
    method: init.method ?? "GET",
    headers: { "Content-Type": "application/json", "X-API-Key": c.apiKey },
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

/**
 * Adresse publique d'une route de Maketia pour un service extérieur (OpenWA). Si les déploiements Vercel sont
 * protégés et que le contournement pour l'automatisation est activé, on ajoute son secret, sinon Vercel refuse.
 */
export function publicEndpoint(path: string): string {
  const url = new URL(path, siteUrl() + "/");
  const bypass = envOptional("VERCEL_AUTOMATION_BYPASS_SECRET");
  if (bypass) url.searchParams.set("x-vercel-protection-bypass", bypass);
  return url.toString();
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
      url: publicEndpoint("/api/openwa/webhook"),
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

/** Retrouve une session par son nom (après une coupure entre la création chez OpenWA et l'écriture en base). */
export async function findSessionByName(name: string): Promise<WaSession | null> {
  const list = await call<WaSession[] | { data?: WaSession[] }>("/sessions", {}, 8_000);
  const rows = Array.isArray(list) ? list : list.data ?? [];
  const hit = rows.find((s) => s.name === name);
  return hit ? asSession(hit) : null;
}

export async function logoutSession(id: string): Promise<void> {
  await call(`/sessions/${encodeURIComponent(id)}/logout`, { method: "POST" }).catch(() => {});
}
