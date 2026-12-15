// Reçu vérifiable : la preuve, côté serveur, qu'un paiement est bien arrivé. Une capture d'écran Wave ou Orange
// Money se truque en quelques secondes ; ce lien, non. Rien de personnel n'y figure en clair.
import Link from "next/link";
import { FaCircleCheck, FaCircleXmark } from "react-icons/fa6";
import { one } from "@/lib/db/index.ts";
import { formatXof } from "@/lib/core/money.ts";
import { maskEmail } from "@/lib/core/receipt.ts";
import { receiptOk } from "@/lib/services/receipts.ts";
import { Logo } from "@/components/landing/Art.tsx";

export const dynamic = "force-dynamic";
export const metadata = { title: "Reçu Maketia", robots: { index: false, follow: false } };

export default async function Receipt({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ v?: string }> }) {
  const { id } = await params;
  const { v } = await searchParams;
  const ok = v ? await receiptOk(id, v) : false;
  const order = ok
    ? await one<{ status: string; amount_xof: number; paid_at: Date | string | null; channel: string | null; buyer_email: string; title: string; shop: string | null; reference: string }>`
        select o.status, o.amount_xof, o.paid_at, o.channel, o.buyer_email, p.title, coalesce(c.display_name, '') as shop, o.reference
        from orders o join products p on p.id = o.product_id join profiles c on c.id = o.creator_id where o.id = ${id}`
    : null;
  const paid = order?.status === "paid";
  return (
    <main className="container narrow receipt">
      <p><Logo href="/" size={26} /></p>
      {paid && order ? (
        <section className="card">
          <p className="receipt-ok"><FaCircleCheck aria-hidden /> Paiement confirmé par Maketia</p>
          <h1>{formatXof(order.amount_xof)}</h1>
          <dl className="receipt-list">
            <dt>Produit</dt><dd>{order.title}</dd>
            {order.shop && <><dt>Vendeur</dt><dd>{order.shop}</dd></>}
            <dt>Payé le</dt><dd>{order.paid_at ? new Date(order.paid_at).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short", timeZone: "Africa/Abidjan" }) : "—"}</dd>
            {order.channel && <><dt>Moyen</dt><dd>{order.channel}</dd></>}
            <dt>Acheteur</dt><dd>{maskEmail(order.buyer_email)}</dd>
            <dt>Commande</dt><dd>…{order.reference.slice(-6)}</dd>
          </dl>
          <p className="small muted">Ce reçu est vérifié par le serveur de Maketia à partir de la confirmation de l'opérateur de paiement. Il ne dépend d'aucune capture d'écran.</p>
        </section>
      ) : (
        <section className="card">
          <p className="receipt-ko"><FaCircleXmark aria-hidden /> Reçu non valide</p>
          <p>Ce lien ne correspond à aucun paiement confirmé. S'il vient d'une capture d'écran ou d'un message, ne livre rien : seules les ventes affichées dans ton espace Maketia sont payées.</p>
        </section>
      )}
      <p className="small"><Link href="/">Maketia</Link></p>
    </main>
  );
}
