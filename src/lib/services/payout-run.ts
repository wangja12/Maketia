import "server-only";
import { adminClient } from "../supabase/admin.ts";
import { computeSplit, formatXof } from "../core/money.ts";
import { envFlag, envOptional } from "../env.ts";
import { notifyCreator } from "./notify.ts";

/**
 * Reversement hebdomadaire, uniquement pour le mode « platform » des créateurs tiers.
 * Ne tourne que si ALLOW_THIRD_PARTY_COLLECTION=true, c'est-à-dire quand le cadre légal est en place.
 * Les ventes de moins de 72 h attendent, pour laisser passer les remboursements.
 */
export async function runPayouts(now = new Date()): Promise<{ payouts: number; skipped: string }> {
  if (!envFlag("ALLOW_THIRD_PARTY_COLLECTION")) return { payouts: 0, skipped: "encaissement pour compte de tiers désactivé" };
  const db = adminClient();
  const cutoff = new Date(now.getTime() - 72 * 3_600_000).toISOString();
  const { data: creators } = await db
    .from("profiles")
    .select("id, payout_name, payout_phone, payout_operator, commission_bps")
    .eq("payment_mode", "platform")
    .eq("is_platform_owner", false)
    .eq("payout_status", "active");
  let count = 0;
  for (const c of creators ?? []) {
    if (!c.payout_phone || !c.payout_operator) continue;
    const { data: orders } = await db
      .from("orders")
      .select("id, amount_xof")
      .eq("creator_id", c.id)
      .eq("status", "paid")
      .eq("payment_mode", "platform")
      .is("payout_id", null)
      .lte("paid_at", cutoff);
    if (!orders?.length) continue;
    const total = orders.reduce((s, o) => s + computeSplit(o.amount_xof, c.commission_bps).creator, 0);
    if (total < 500) continue;

    const { data: payout } = await db
      .from("payouts")
      .insert({ creator_id: c.id, amount_xof: total, mobile: c.payout_phone, operator: c.payout_operator })
      .select("id")
      .single();
    if (!payout) continue;
    await db.from("orders").update({ payout_id: payout.id }).in("id", orders.map((o) => o.id)).is("payout_id", null);

    const waveKey = envOptional("WAVE_PAYOUT_API_KEY");
    if (c.payout_operator === "wave" && waveKey) {
      const res = await fetch("https://api.wave.com/v1/payout", {
        method: "POST",
        headers: { Authorization: `Bearer ${waveKey}`, "Content-Type": "application/json", "Idempotency-Key": payout.id },
        body: JSON.stringify({
          currency: "XOF",
          receive_amount: String(total),
          mobile: c.payout_phone,
          name: c.payout_name ?? undefined,
          client_reference: payout.id,
          payment_reason: "Ventes Maketia",
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { id?: string; status?: string; fee?: string; payout_error?: { error_message?: string } };
      const ok = res.ok && json.status !== "failed";
      await db
        .from("payouts")
        .update({
          status: ok ? (json.status === "succeeded" ? "succeeded" : "processing") : "failed",
          provider_ref: json.id ?? null,
          fee_xof: json.fee ? Number(json.fee) : null,
          error: ok ? null : json.payout_error?.error_message ?? `HTTP ${res.status}`,
          sent_at: new Date().toISOString(),
        })
        .eq("id", payout.id);
      if (ok) await notifyCreator(c.id, "payout", "Versement envoyé", `💸 ${formatXof(total)} viennent d'être envoyés sur ton numéro Wave.`);
    } else {
      // Autres opérateurs : versement à faire à la main par le propriétaire, depuis le tableau des versements.
      await db.from("payouts").update({ status: "manual" }).eq("id", payout.id);
    }
    count++;
  }
  return { payouts: count, skipped: "" };
}
