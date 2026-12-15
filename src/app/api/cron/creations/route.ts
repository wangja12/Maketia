import { heartbeat } from "@/lib/services/heartbeat.ts";
import { advanceDueJobs } from "@/lib/services/creation.ts";
import { fail, isCronAuthorized, json } from "@/lib/http.ts";

export const maxDuration = 300;

/** Fait avancer les créations sur commande, même quand l'acheteur a fermé sa page. */
export async function GET(req: Request) {
  if (!isCronAuthorized(req)) return fail("Non autorisé.", 401);
  return json(await heartbeat("creations", () => advanceDueJobs()));
}
