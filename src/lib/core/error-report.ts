// Envoi d'une erreur à un service compatible Sentry (Sentry, GlitchTip, Bugsink…) sans bibliothèque (tests/error-report.test.ts).
// Les adresses e-mail et numéros de téléphone sont masqués avant l'envoi.

export interface Dsn { endpoint: string; publicKey: string }

/** « https://<clé>@<hôte>/<projet> » -> adresse d'envoi. null si la forme n'est pas reconnue. */
export function parseDsn(dsn: string | null | undefined): Dsn | null {
  if (!dsn) return null;
  let u: URL;
  try { u = new URL(dsn.trim()); } catch { return null; }
  const project = u.pathname.replace(/^\/+|\/+$/g, "");
  if (u.protocol !== "https:" || !u.username || !/^\d+$/.test(project.split("/").pop() ?? "")) return null;
  const parts = project.split("/");
  const id = parts.pop()!;
  const prefix = parts.length ? `/${parts.join("/")}` : "";
  return { endpoint: `https://${u.host}${prefix}/api/${id}/envelope/`, publicKey: decodeURIComponent(u.username) };
}

export function scrub(text: string): string {
  return text
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[e-mail]")
    .replace(/\+?\d[\d .-]{7,}\d/g, "[numéro]")
    .slice(0, 4000);
}

export function envelope(err: { name?: string; message?: string; stack?: string }, ctx: { path?: string; env?: string; release?: string }, eventId: string, now = new Date()): string {
  const header = JSON.stringify({ event_id: eventId, sent_at: now.toISOString() });
  const event = JSON.stringify({
    event_id: eventId,
    timestamp: now.getTime() / 1000,
    platform: "node",
    level: "error",
    environment: ctx.env ?? "production",
    release: ctx.release,
    transaction: ctx.path ? scrub(ctx.path.split("?")[0]) : undefined,
    exception: { values: [{ type: err.name ?? "Error", value: scrub(err.message ?? "Erreur"), stacktrace: err.stack ? { frames: [] } : undefined }] },
    extra: err.stack ? { stack: scrub(err.stack) } : undefined,
  });
  const item = JSON.stringify({ type: "event", content_type: "application/json" });
  return `${header}\n${item}\n${event}\n`;
}
