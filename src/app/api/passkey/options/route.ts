import { currentUser, safeNextPath } from "@/lib/auth/index.ts";
import { one, q } from "@/lib/db/index.ts";
import { fail, json } from "@/lib/http.ts";
import { newChallenge, relyingParty, sameOrigin, userHandle } from "@/lib/services/passkeys.ts";
import { clientIp, overLimit } from "@/lib/services/ratelimit.ts";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail("Requête refusée.", 403);
  if (await overLimit("passkey", clientIp(req.headers), 30, 60)) return fail("Trop d'essais. Réessaie dans une heure.", 429);
  const body = (await req.json().catch(() => ({}))) as { mode?: string };
  const { rpId } = relyingParty(req);
  if (body.mode === "register") {
    const user = await currentUser();
    if (!user) return fail("Connecte-toi d'abord.", 401);
    const p = await one<{ email_verified: boolean; display_name: string | null }>`select email_verified, display_name from profiles where id = ${user.id}`;
    if (!p?.email_verified) return fail("Confirme d'abord ton adresse e-mail (connexion par Google ou par lien e-mail).", 403);
    const existing = await q<{ credential_id: string }>`select credential_id from passkeys where profile_id = ${user.id}`;
    const challenge = await newChallenge("register", user.id);
    return json({
      challenge,
      rp: { id: rpId, name: "Maketia" },
      user: { id: userHandle(user.id), name: user.email, displayName: p.display_name || user.email },
      pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -8 }, { type: "public-key", alg: -257 }],
      authenticatorSelection: { residentKey: "required", userVerification: "preferred" },
      excludeCredentials: existing.map((e) => ({ type: "public-key", id: e.credential_id })),
      attestation: "none",
      timeout: 120000,
    });
  }
  const challenge = await newChallenge("login", null);
  return json({ challenge, rpId, userVerification: "preferred", timeout: 120000, next: safeNextPath(new URL(req.url).searchParams.get("next")) });
}
