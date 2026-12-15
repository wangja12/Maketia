"use server";
// Relier son propre numéro WhatsApp (passerelle OpenWA de Maketia) pour relancer ses acheteurs qui l'ont accepté.
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { currentUser } from "@/lib/auth/index.ts";
import { one, q } from "@/lib/db/index.ts";
import { sessionNameFor } from "@/lib/core/wa-followup.ts";
import { createCreatorSession, openWaConfigured, removeSession, startSession } from "@/lib/services/openwa.ts";

const BACK = "/tableau-de-bord/reglages";

export async function connectWhatsApp(fd: FormData): Promise<void> {
  const user = await currentUser();
  if (!user) return redirect("/connexion");
  if (!openWaConfigured()) return redirect(`${BACK}?wa=indisponible#whatsapp`);
  if (fd.get("accept") !== "on") return redirect(`${BACK}?wa=accord#whatsapp`);
  const p = await one<{ wa_session_id: string | null }>`select wa_session_id from profiles where id = ${user.id}`;
  try {
    if (p?.wa_session_id) {
      await startSession(p.wa_session_id).catch(() => {});
    } else {
      const s = await createCreatorSession(sessionNameFor(user.id));
      await q`update profiles set wa_session_id = ${s.id}, wa_status = ${s.status}, wa_connected_at = null where id = ${user.id}`;
    }
  } catch (e) {
    console.error("[whatsapp] relier", e);
    return redirect(`${BACK}?wa=erreur#whatsapp`);
  }
  redirect(`${BACK}?wa=qr#whatsapp`);
}

export async function disconnectWhatsApp(): Promise<void> {
  const user = await currentUser();
  if (!user) return redirect("/connexion");
  const p = await one<{ wa_session_id: string | null }>`select wa_session_id from profiles where id = ${user.id}`;
  if (p?.wa_session_id) await removeSession(p.wa_session_id).catch(() => {});
  await q`update profiles set wa_session_id = null, wa_status = null, wa_phone = null, wa_connected_at = null, wa_followups = false where id = ${user.id}`;
  await q`update wa_queue set status = 'skipped', note = 'numéro délié' where creator_id = ${user.id} and status = 'queued'`;
  revalidatePath(BACK);
  redirect(`${BACK}?wa=delie#whatsapp`);
}

export async function setFollowUps(fd: FormData): Promise<void> {
  const user = await currentUser();
  if (!user) return redirect("/connexion");
  const on = fd.get("on") === "on";
  await q`update profiles set wa_followups = ${on} where id = ${user.id} and wa_session_id is not null`;
  if (!on) await q`update wa_queue set status = 'skipped', note = 'relances coupées' where creator_id = ${user.id} and status = 'queued'`;
  revalidatePath(BACK);
  redirect(`${BACK}?wa=${on ? "on" : "off"}#whatsapp`);
}
