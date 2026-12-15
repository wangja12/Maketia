// Export comptable d'une année de ventes payées (CSV, lisible par Excel) : pour la comptabilité et le fisc.
import { currentUser } from "@/lib/auth/index.ts";
import { q } from "@/lib/db/index.ts";
import { toCsv } from "@/lib/core/csv.ts";

export async function GET(req: Request) {
  const user = await currentUser();
  if (!user) return new Response("Connecte-toi.", { status: 401 });
  const year = Number(new URL(req.url).searchParams.get("annee")) || new Date().getUTCFullYear();
  if (year < 2024 || year > 2100) return new Response("Année invalide.", { status: 400 });
  const rows = await q<{ paid_at: Date | string; reference: string; title: string; amount_xof: number; commission_xof: number | null; payment_fee_xof: number | null; channel: string | null; buyer_country: string | null }>`
    select o.paid_at, o.reference, p.title, o.amount_xof, o.commission_xof, o.payment_fee_xof, o.channel, o.buyer_country
    from orders o join products p on p.id = o.product_id
    where o.creator_id = ${user.id} and o.status = 'paid'
      and o.paid_at >= ${`${year}-01-01`}::date and o.paid_at < ${`${year + 1}-01-01`}::date
    order by o.paid_at`;
  const csv = toCsv(
    ["Date", "Commande", "Produit", "Montant (FCFA)", "Commission Maketia (FCFA)", "Frais de paiement (FCFA)", "Net (FCFA)", "Moyen de paiement", "Pays de l'acheteur"],
    rows.map((r) => [
      new Date(r.paid_at).toISOString().slice(0, 10),
      r.reference.slice(-6),
      r.title,
      r.amount_xof,
      r.commission_xof ?? 0,
      r.payment_fee_xof ?? 0,
      r.amount_xof - (r.commission_xof ?? 0) - (r.payment_fee_xof ?? 0),
      r.channel ?? "",
      r.buyer_country ?? "",
    ]),
  );
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="maketia-ventes-${year}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
