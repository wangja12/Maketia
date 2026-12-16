"use server";
// Propriétaire de Maketia : crée un lien d'appairage à usage unique (2 heures) pour la commande d'installation OpenWA.
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth/index.ts";
import { one, q } from "@/lib/db/index.ts";
import { randomHex } from "@/lib/core/upload.ts";
import { pairingHash } from "@/lib/core/openwa.ts";
import { logSecurity } from "@/lib/services/security-log.ts";

export async function createOpenWaPairing(): Promise<void> {
  const user = await currentUser();
  if (!user) return redirect("/connexion");
  const me = await one<{ is_platform_owner: boolean }>`select is_platform_owner from profiles where id = ${user.id}`;
  if (!me?.is_platform_owner) {
    await logSecurity("acces_refuse", { action: "appairage_openwa" }, user.id).catch(() => {});
    throw new Error("Réservé à Maketia.");
  }
  await logSecurity("appairage_openwa_cree", {}, user.id).catch(() => {});
  const code = randomHex(24);
  await q`insert into openwa_pairings (code_hash, created_by, expires_at) values (${await pairingHash(code)}, ${user.id}, now() + interval '2 hours')`;
  redirect(`/tableau-de-bord/lancement?appairage=${code}#whatsapp`);
}
