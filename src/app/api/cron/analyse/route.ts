import { heartbeat } from "@/lib/services/heartbeat.ts";
import { antivirusSelfTest, rescanFiles } from "@/lib/services/file-scan.ts";
import { fail, isCronAuthorized, json } from "@/lib/http.ts";

export const maxDuration = 300;

/** Analyse antivirus des fichiers en attente et nouvelle analyse hebdomadaire des fichiers vendus. */
export async function GET(req: Request) {
  if (!isCronAuthorized(req)) return fail("Non autorisé.", 401);
  // ?test=eicar : vérifie, le jour de la mise en ligne, que l'antivirus bloque bien un fichier de test.
  if (new URL(req.url).searchParams.get("test") === "eicar") return json(await antivirusSelfTest());
  return json(await heartbeat("analyse", () => rescanFiles()));
}
