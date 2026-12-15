// Appairage du serveur OpenWA : le script d'installation envoie l'adresse et la clé du serveur, avec un code à usage
// unique (2 heures) créé par le propriétaire de Maketia sur la page Lancement. La clé est gardée chiffrée.
import { one, q } from "@/lib/db/index.ts";
import { env } from "@/lib/env.ts";
import { encryptSecret } from "@/lib/core/cryptobox.ts";
import { openWaBase, pairingHash, validPairingCode } from "@/lib/core/openwa.ts";
import { clientIp, overLimit } from "@/lib/services/ratelimit.ts";
import { forgetOpenWaConfig } from "@/lib/services/openwa.ts";

export const dynamic = "force-dynamic";

function text(msg: string, status: number) {
  return new Response(msg + "\n", { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });
}

export async function POST(req: Request, ctx: { params: Promise<{ code: string }> }) {
  if (await overLimit("openwa-pair", clientIp(req.headers), 10, 60)) return text("Trop d'essais. Réessaie dans une heure.", 429);
  const { code } = await ctx.params;
  if (!validPairingCode(code)) return text("Lien d'appairage invalide.", 404);
  const hash = await pairingHash(code);
  const row = await one<{ code_hash: string }>`
    select code_hash from openwa_pairings where code_hash = ${hash} and used_at is null and expires_at > now()`;
  if (!row) return text("Lien d'appairage expiré ou déjà utilisé. Génères-en un nouveau dans Maketia.", 410);

  let body: { url?: unknown; apiKey?: unknown };
  try {
    body = await req.json();
  } catch {
    return text("Requête invalide.", 400);
  }
  const base = openWaBase(typeof body.url === "string" ? body.url : null);
  const apiKey = typeof body.apiKey === "string" ? body.apiKey.trim() : "";
  if (!base) return text("Adresse du serveur invalide : https obligatoire.", 400);
  if (apiKey.length < 32 || apiKey.length > 200) return text("Clé d'accès invalide.", 400);

  // On vérifie que le serveur répond et accepte la clé avant de l'enregistrer.
  try {
    const res = await fetch(`${base}/api/sessions`, { headers: { "X-API-Key": apiKey }, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10_000) });
    if (!res.ok) return text(`Le serveur OpenWA refuse la clé (code ${res.status}).`, 400);
  } catch {
    return text("Maketia n'arrive pas à joindre le serveur OpenWA.", 400);
  }

  const used = await q`update openwa_pairings set used_at = now() where code_hash = ${hash} and used_at is null returning code_hash`;
  if (!used.length) return text("Lien d'appairage déjà utilisé.", 410);
  const boxed = await encryptSecret(JSON.stringify({ url: base, apiKey }), env("ENCRYPTION_KEY"));
  await q`insert into platform_settings (key, value_enc) values ('openwa', ${boxed})
          on conflict (key) do update set value_enc = excluded.value_enc, updated_at = now()`;
  forgetOpenWaConfig();
  return text("Serveur relié à Maketia.", 200);
}
