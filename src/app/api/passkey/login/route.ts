import { fail, json } from "@/lib/http.ts";
import { safeNextPath } from "@/lib/auth/index.ts";
import { finishLogin, sameOrigin } from "@/lib/services/passkeys.ts";
import { clientIp, overLimit } from "@/lib/services/ratelimit.ts";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail("Requête refusée.", 403);
  if (await overLimit("passkey-login", clientIp(req.headers), 30, 60)) return fail("Trop d'essais. Réessaie dans une heure.", 429);
  const body = (await req.json().catch(() => null)) as { id?: string; authenticatorData?: string; clientDataJSON?: string; signature?: string; next?: string } | null;
  if (!body?.id || !body.authenticatorData || !body.clientDataJSON || !body.signature) return fail("Réponse incomplète.");
  const user = await finishLogin(req, { id: body.id, authenticatorData: body.authenticatorData, clientDataJSON: body.clientDataJSON, signature: body.signature });
  if (!user) return fail("Cette clé d'accès n'a pas été reconnue. Connecte-toi autrement, puis ajoute-la dans Réglages.", 401);
  return json({ ok: true, next: safeNextPath(body.next) });
}
