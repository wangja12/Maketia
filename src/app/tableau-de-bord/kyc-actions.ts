"use server";
// Vérification d'identité légère (avant le premier versement) : envoi de la pièce par le créateur, décision par Maketia.
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { currentUser } from "@/lib/auth/index.ts";
import { one, q } from "@/lib/db/index.ts";
import { randomHex, sniffImage } from "@/lib/core/upload.ts";
import { removeStored, storeBytes } from "@/lib/storage.ts";
import { notifyCreator } from "@/lib/services/notify.ts";
import { logSecurity } from "@/lib/services/security-log.ts";

const MAX = 1_900_000;

export async function submitKyc(fd: FormData): Promise<void> {
  const user = await currentUser();
  if (!user) return redirect("/connexion");
  const file = fd.get("piece");
  if (!(file instanceof Blob) || file.size === 0) return redirect("/tableau-de-bord/reglages?identite=vide#identite");
  if (file.size > MAX) return redirect("/tableau-de-bord/reglages?identite=lourd#identite");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const img = sniffImage(bytes);
  const isPdf = bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;
  if (!img && !isPdf) return redirect("/tableau-de-bord/reglages?identite=format#identite");
  const ext = img ? img.ext : "pdf";
  const path = `kyc/${user.id}/${randomHex(12)}.${ext}`;
  await storeBytes(path, bytes, img ? img.type : "application/pdf");
  const old = await one<{ kyc_doc_path: string | null }>`select kyc_doc_path from profiles where id = ${user.id}`;
  await q`update profiles set kyc_status = 'pending', kyc_doc_path = ${path}, kyc_submitted_at = now(), kyc_note = null where id = ${user.id}`;
  if (old?.kyc_doc_path && old.kyc_doc_path !== path) await removeStored(old.kyc_doc_path).catch(() => {});
  redirect("/tableau-de-bord/reglages?identite=ok#identite");
}

export async function reviewKyc(fd: FormData): Promise<void> {
  const user = await currentUser();
  if (!user) return redirect("/connexion");
  const me = await one<{ is_platform_owner: boolean }>`select is_platform_owner from profiles where id = ${user.id}`;
  if (!me?.is_platform_owner) {
    await logSecurity("acces_refuse", { action: "kyc" }, user.id).catch(() => {});
    throw new Error("Réservé à Maketia.");
  }
  const creatorId = String(fd.get("creator_id") ?? "");
  const decision = fd.get("decision") === "approve" ? "approved" : "rejected";
  const note = String(fd.get("note") ?? "").trim().slice(0, 300) || null;
  const done = await q`update profiles set kyc_status = ${decision}, kyc_note = ${note} where id::text = ${creatorId} and kyc_status = 'pending' returning id`;
  if (done.length) {
    await logSecurity("kyc_decision", { decision }, user.id).catch(() => {});
    await notifyCreator(
      creatorId,
      "payout",
      decision === "approved" ? "Identité vérifiée" : "Pièce d'identité à renvoyer",
      decision === "approved"
        ? "✅ Ton identité est vérifiée : tes versements pourront partir dès qu'ils sont ouverts."
        : `Ta pièce d'identité n'a pas pu être validée${note ? ` : ${note}` : ""}. Renvoie-la depuis Réglages.`,
    ).catch(() => {});
  }
  revalidatePath("/tableau-de-bord/lancement");
}

export async function deletePasskey(fd: FormData): Promise<void> {
  const user = await currentUser();
  if (!user) return redirect("/connexion");
  await q`delete from passkeys where id::text = ${String(fd.get("id") ?? "")} and profile_id = ${user.id}`;
  revalidatePath("/tableau-de-bord/reglages");
}

export async function setDirectory(fd: FormData): Promise<void> {
  const user = await currentUser();
  if (!user) return redirect("/connexion");
  await q`update profiles set in_directory = ${fd.get("in_directory") === "on"} where id = ${user.id}`;
  revalidatePath("/tableau-de-bord/reglages");
  revalidatePath("/decouvrir");
}
