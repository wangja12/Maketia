"use server";
// Création d'un relevé de revenus vérifiable : chiffres figés à partir des seules ventes payées de la période.
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth/index.ts";
import { one } from "@/lib/db/index.ts";
import { statementCode, statementPeriod } from "@/lib/core/statement.ts";

export async function createStatement(fd: FormData): Promise<void> {
  const user = await currentUser();
  if (!user) return redirect("/connexion");
  const period = statementPeriod(String(fd.get("periode") ?? ""));
  if (!period) throw new Error("Période invalide.");
  const t = await one<{ sales: number; gross: number; commission: number; fees: number; affiliates: number; earned: number }>`
    with o as (
      select id, amount_xof, coalesce(commission_xof, 0) as commission_xof, coalesce(payment_fee_xof, 0) as payment_fee_xof from orders
      where creator_id = ${user.id} and status = 'paid' and paid_at >= ${period.start}::date and paid_at < ${period.end}::date
    )
    select (select count(*)::int from o) as sales,
           (select coalesce(sum(amount_xof), 0)::int from o) as gross,
           (select coalesce(sum(commission_xof), 0)::int from o) as commission,
           (select coalesce(sum(payment_fee_xof), 0)::int from o) as fees,
           (select coalesce(sum(c.amount_xof), 0)::int from commissions c where c.order_id in (select id from o) and c.kind = 'affiliate' and c.status <> 'cancelled') as affiliates,
           (select coalesce(sum(c.amount_xof), 0)::int from commissions c join orders x on x.id = c.order_id
              where c.beneficiary_id = ${user.id} and c.status <> 'cancelled' and x.status = 'paid'
                and x.paid_at >= ${period.start}::date and x.paid_at < ${period.end}::date) as earned`;
  if (!t) throw new Error("Calcul impossible.");
  const net = t.gross - t.commission - t.fees - t.affiliates + t.earned;
  let code = "";
  for (let i = 0; i < 5; i++) {
    code = statementCode(crypto.getRandomValues(new Uint8Array(10)));
    const row = await one<{ id: string }>`
      insert into revenue_statements (creator_id, code, period_start, period_end, sales, gross_xof, commission_xof, fees_xof, affiliates_xof, earned_xof, net_xof)
      values (${user.id}, ${code}, ${period.start}::date, ${period.end}::date, ${t.sales}, ${t.gross}, ${t.commission}, ${t.fees}, ${t.affiliates}, ${t.earned}, ${net})
      on conflict (code) do nothing returning id`;
    if (row) break;
    code = "";
  }
  if (!code) throw new Error("Réessaie dans un instant.");
  redirect(`/releve/${code}`);
}
