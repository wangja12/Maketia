import { heartbeat } from "@/lib/services/heartbeat.ts";
import { runOptimizer } from "@/lib/services/optimize-run.ts";
import { fail, isCronAuthorized, json } from "@/lib/http.ts";

export const maxDuration = 300;

export async function GET(req: Request) {
  if (!isCronAuthorized(req)) return fail("Non autorisé.", 401);
  return json(await heartbeat("optimize", () => runOptimizer()));
}
