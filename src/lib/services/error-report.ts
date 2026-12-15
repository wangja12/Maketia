import "server-only";
// Erreurs du serveur envoyées à Sentry, GlitchTip ou Bugsink si SENTRY_DSN est réglé (sinon rien).
import { envOptional } from "../env.ts";
import { envelope, parseDsn } from "../core/error-report.ts";

export async function reportError(err: unknown, path?: string): Promise<void> {
  const dsn = parseDsn(envOptional("SENTRY_DSN"));
  if (!dsn) return;
  const e = err instanceof Error ? err : new Error(String(err));
  const id = crypto.randomUUID().replace(/-/g, "");
  await fetch(dsn.endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-sentry-envelope",
      "X-Sentry-Auth": `Sentry sentry_version=7, sentry_client=maketia/1.0, sentry_key=${dsn.publicKey}`,
    },
    body: envelope(e, { path, env: process.env.VERCEL_ENV ?? process.env.NODE_ENV, release: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) }, id),
    signal: AbortSignal.timeout(4_000),
  }).catch(() => {});
}
