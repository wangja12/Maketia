import { InstallApp } from "@/components/InstallApp.tsx";
import Link from "next/link";
import { currentUser } from "@/lib/auth/index.ts";
import { q } from "@/lib/db/index.ts";
import { formatXof } from "@/lib/core/money.ts";
import { FaDownload, FaPlay } from "react-icons/fa6";
import { BuyerLogin } from "./BuyerLogin.tsx";
import { ReviewForm } from "./ReviewForm.tsx";
import { defaultReviewName } from "@/lib/core/reviews.ts";

export const dynamic = "force-dynamic";
export const metadata = { title: "Mes achats", robots: { index: false, follow: false } };

const day = (v: unknown) => new Date(String(v instanceof Date ? v.toISOString() : v)).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });

/** Espace acheteur : tous les achats payés avec l'adresse vérifiée, chez tous les créateurs Maketia. */
export default async function MyPurchases() {
  const user = await currentUser();
  if (!user) {
    return (
      <main className="container narrow buyer">
        <h1>Mes achats</h1>
        <p>Retrouve tous tes produits et tes paiements. Entre l'e-mail ou le numéro utilisé à l'achat : on t'envoie un code.</p>
        <BuyerLogin />
      </main>
    );
  }
  const email = user.email.toLowerCase();
  // L'e-mail vient de la session vérifiée : on ne montre que les achats faits avec cette adresse.
  const orders = await q<{
    reference: string;
    amount_xof: number;
    paid_at: unknown;
    created_at: unknown;
    kind: string;
    product_id: string;
    title: string;
    type: "file" | "course";
    has_access: boolean;
    buyer_name: string | null;
    r_rating: number | null;
    r_body: string | null;
    r_name: string | null;
  }>`
    select o.reference, o.amount_xof, o.paid_at, o.created_at, o.kind, o.product_id, p.title, p.type, o.buyer_name,
           exists (select 1 from access_grants g where g.order_id = o.id and not g.revoked) as has_access,
           r.rating as r_rating, r.body as r_body, r.display_name as r_name
    from orders o join products p on p.id = o.product_id
    left join reviews r on r.order_id = o.id
    where lower(o.buyer_email) = ${email} and o.status = 'paid'
    order by coalesce(o.paid_at, o.created_at) desc
    limit 200`;
  const total = orders.reduce((s, o) => s + o.amount_xof, 0);

  return (
    <main className="container narrow buyer">
      <h1>Mes achats</h1>
      <InstallApp offer />
      <p className="muted">
        {orders.length === 0
          ? `Aucun achat payé avec ${email}.`
          : `${orders.length} achat${orders.length > 1 ? "s" : ""} avec ${email} · ${formatXof(total)} au total.`}
      </p>
      {orders.length > 0 && (
        <ul className="buyer-list">
          {orders.map((o) => (
            <li key={o.reference} className="card">
              <div className="buyer-item">
                <div>
                  <b>{o.title}</b>
                  <p className="small muted" style={{ margin: "4px 0 0" }}>
                    {o.type === "course" ? "Formation" : "Fichier"} · {formatXof(o.amount_xof)} · payé le {day(o.paid_at ?? o.created_at)}
                  </p>
                  <p className="small muted" style={{ margin: 0 }}>Reçu {o.reference}</p>
                  {o.kind === "main" && (
                    <ReviewForm
                      reference={o.reference}
                      initial={{ rating: o.r_rating, body: o.r_body ?? "", name: o.r_name ?? defaultReviewName(o.buyer_name), exists: o.r_rating != null }}
                    />
                  )}
                </div>
                {o.has_access && (
                  o.type === "course" ? (
                    <Link className="button merci-btn" href={`/formation/${o.product_id}`}><FaPlay aria-hidden /> Ouvrir</Link>
                  ) : (
                    <Link className="button merci-btn" href={`/merci/${o.reference}`}><FaDownload aria-hidden /> Télécharger</Link>
                  )
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
