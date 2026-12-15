import { currentUser } from "@/lib/auth/index.ts";
import { fail, json } from "@/lib/http.ts";
import { finishRegistration, sameOrigin } from "@/lib/services/passkeys.ts";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail("Requête refusée.", 403);
  const user = await currentUser();
  if (!user) return fail("Connecte-toi d'abord.", 401);
  const body = (await req.json().catch(() => null)) as { attestationObject?: string; clientDataJSON?: string; name?: string } | null;
  if (!body?.attestationObject || !body.clientDataJSON) return fail("Réponse incomplète.");
  const err = await finishRegistration(req, user, { attestationObject: body.attestationObject, clientDataJSON: body.clientDataJSON, name: body.name });
  return err ? fail(err) : json({ ok: true });
}
