import { heartbeat } from "@/lib/services/heartbeat.ts";
import { runRecovery } from "@/lib/services/recovery-run.ts";
import { runAutomations } from "@/lib/services/automations-run.ts";
import { fail, isCronAuthorized, json } from "@/lib/http.ts";

export const maxDuration = 300;

export async function GET(req: Request) {
  if (!isCronAuthorized(req)) return fail("Non autorisé.", 401);
  // Relances d'abandon, puis messages automatiques des créateurs.
  return json(await heartbeat("recovery", async () => {
    const recovery = await runRecovery();
    const automations = await runAutomations().catch((e) => {
      console.error("[cron] automatisations", e);
      return { sent: 0 };
    });
    return { ...recovery, automations: automations.sent };
  }));
}
