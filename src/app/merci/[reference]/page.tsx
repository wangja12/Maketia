import Link from "next/link";
import { notFound } from "next/navigation";
import { adminClient } from "@/lib/supabase/admin.ts";
import { confirmWithPaystack } from "@/lib/services/orders.ts";
import { downloadLink } from "@/lib/services/downloads.ts";
import { formatXof } from "@/lib/core/money.ts";

export const dynamic = "force-dynamic";

/**
 * Page de retour après paiement. La référence est longue et aléatoire : elle sert de clé d'accès,
 * c'est pourquoi elle est aussi envoyée par e-mail à l'acheteur.
 */
export default async function ThankYou({ params }: { params: Promise<{ reference: string }> }) {
  const { reference } = await params;
  if (!/^MK-[A-Z0-9]{20}$/.test(reference)) notFound();
  const db = adminClient();
  const { data: order } = await db
    .from("orders")
    .select("id, status, amount_xof, buyer_email, product_id, products(title, type, slug, download_ttl_hours)")
    .eq("reference", reference)
    .single();
  if (!order) notFound();

  let status = order.status;
  if (status === "pending" || status === "abandoned") {
    try {
      status = await confirmWithPaystack(reference);
    } catch (e) {
      console.error("[merci]", e);
    }
  }
  const product = (Array.isArray(order.products) ? order.products[0] : order.products) as {
    title: string;
    type: "file" | "course";
    slug: string;
    download_ttl_hours: number;
  };

  if (status !== "paid") {
    return (
      <main className="container narrow">
        <h1>Paiement en attente</h1>
        <p>
          Nous n'avons pas encore la confirmation du paiement pour « {product.title} ». Si tu viens de valider sur ton téléphone,
          patiente une minute puis recharge cette page.
        </p>
        <div className="row">
          <a className="button" href={`/merci/${reference}`}>Recharger</a>
          <Link className="button secondary" href={`/p/${product.slug}`}>Revenir à la page</Link>
        </div>
      </main>
    );
  }

  const { data: grant } = await db.from("access_grants").select("id, includes_bump").eq("order_id", order.id).single();
  const { data: files } = grant
    ? await db.from("product_files").select("id, filename, is_bump").eq("product_id", order.product_id).order("created_at")
    : { data: [] };
  const deliverable = (files ?? []).filter((f) => !f.is_bump || grant?.includes_bump);
  const links = grant
    ? await Promise.all(deliverable.map(async (f) => ({ ...f, url: await downloadLink(grant.id, f.id, product.download_ttl_hours) })))
    : [];

  return (
    <main className="container narrow">
      <h1>Merci, c'est payé.</h1>
      <p>
        Tu as acheté « {product.title} » pour {formatXof(order.amount_xof)}. Une copie de cet accès a été envoyée à {order.buyer_email}.
      </p>
      {product.type === "course" && (
        <div className="card">
          <p>Ta formation t'attend dans ton espace. Connecte-toi avec {order.buyer_email} pour y accéder, sur n'importe quel appareil.</p>
          <Link className="button" href={`/connexion?next=/formation/${order.product_id}`}>Accéder à ma formation</Link>
        </div>
      )}
      {links.length > 0 && (
        <div className="card">
          <h2>Tes fichiers</h2>
          <ul>
            {links.map((l) => (
              <li key={l.id}><a href={l.url}>{l.filename}</a></li>
            ))}
          </ul>
          <p className="small muted">
            Ces liens sont valables {product.download_ttl_hours} heures. Reviens sur cette page pour en obtenir de nouveaux.
          </p>
        </div>
      )}
    </main>
  );
}
