// Point d'entrée de Next.js pour les erreurs du serveur : envoyées au suivi d'erreurs si SENTRY_DSN est réglé.
export async function register() {}

export async function onRequestError(err: unknown, request: { path: string }) {
  if (!process.env.SENTRY_DSN || process.env.NEXT_RUNTIME === "edge") return;
  const { reportError } = await import("./lib/services/error-report.ts");
  await reportError(err, request.path);
}
