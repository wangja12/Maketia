"use server";
// Retraits : le créateur demande, le propriétaire de Maketia verse puis marque le versement comme fait.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth/index.ts";
import { one, q } from "@/lib/db/index.ts";
import { formatXof } from "@/lib/core/money.ts";
import { requestWithdrawal } from "@/lib/services/earnings.ts";
import { notifyCreator } from "@/lib/services/notify.ts";

export async function askWithdrawal(): Promise<void> {
  const user = await currentUser();
  if (!user) return redirect("/connexion");
  const r = await requestWithdrawal(user.id);
  if (!r.ok) return redirect(`/tableau-de-bord/releve?retrait=${encodeURIComponent(r.error)}`);
  const owner = await one<{ id: string }>`select id from profiles where is_platform_owner order by created_at limit 1`;
  if (owner) {
    await notifyCreator(owner.id, "payout", "Demande de retrait", `💸 Un créateur demande le retrait de ${formatXof(r.amount)}. Tout est dans État du lancement.`).catch(() => {});
  }
  revalidatePath("/tableau-de-bord/releve");
  redirect("/tableau-de-bord/releve?retrait=ok");
}

/** Le propriétaire a envoyé l'argent lui-même : il note la référence de l'opérateur. */
export async function markPayoutSent(fd: FormData): Promise<void> {
  const user = await currentUser();
  if (!user) return redirect("/connexion");
  const me = await one<{ is_platform_owner: boolean }>`select is_platform_owner from profiles where id = ${user.id}`;
  if (!me?.is_platform_owner) throw new Error("Réservé au propriétaire.");
  const id = String(fd.get("id") ?? "");
  const ref = String(fd.get("ref") ?? "").trim().slice(0, 80);
  if (!/^[0-9a-f-]{36}$/.test(id) || !ref) throw new Error("Référence du transfert manquante.");
  const done = await one<{ creator_id: string; amount_xof: number }>`
    update payouts set status = 'succeeded', provider_ref = ${ref}, sent_at = now()
    where id = ${id} and status in ('queued','manual','processing') returning creator_id, amount_xof`;
  if (done) {
    await notifyCreator(done.creator_id, "payout", "Retrait versé", `💸 ${formatXof(done.amount_xof)} viennent d'être envoyés sur ton numéro Mobile Money.`).catch(() => {});
  }
  revalidatePath("/tableau-de-bord/lancement");
}
