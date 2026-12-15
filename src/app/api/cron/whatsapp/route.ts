import { runFollowUps } from "@/lib/services/wa-followup.ts";
import { fail, isCronAuthorized, json } from "@/lib/http.ts";

export const maxDuration = 300;

/** Envoie les relances WhatsApp en file, avec une pause entre deux messages d'un même numéro. */
export async function GET(req: Request) {
  if (!isCronAuthorized(req)) return fail("Non autorisé.", 401);
  return json(await runFollowUps(270_000));
}
