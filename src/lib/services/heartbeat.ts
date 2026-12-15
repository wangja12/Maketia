import "server-only";
// Battement des tâches planifiées vers healthchecks.io (HC_PING_KEY) : tu es prévenu si une tâche ne tourne plus
// ou échoue. Sans clé, rien n'est envoyé.
import { envOptional } from "../env.ts";
import { reportError } from "./error-report.ts";

async function ping(job: string, ok: boolean): Promise<void> {
  const key = envOptional("HC_PING_KEY");
  if (!key || !/^[A-Za-z0-9_-]{10,64}$/.test(key)) return;
  await fetch(`https://hc-ping.com/${key}/maketia-${job}${ok ? "" : "/fail"}?create=1`, { signal: AbortSignal.timeout(5_000) }).catch(() => {});
}

export async function heartbeat<T>(job: string, run: () => Promise<T>): Promise<T> {
  try {
    const out = await run();
    await ping(job, true);
    return out;
  } catch (e) {
    await ping(job, false);
    await reportError(e, `/api/cron/${job}`);
    throw e;
  }
}
