import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth/index.ts";
import { q } from "@/lib/db/index.ts";

export const metadata = { title: "Mes achats", robots: { index: false, follow: false } };

export default async function MyPurchases() {
  const user = await currentUser();
  if (!user) return redirect("/connexion?next=/mes-achats");
  const email = user.email.toLowerCase();
  // L'e-mail vient de la session vérifiée : on ne montre que les accès liés à cette adresse.
  const grants = await q<{ id: string; product_id: string; title: string; type: string; reference: string }>`
    select g.id, g.product_id, p.title, p.type, o.reference
    from access_grants g
    join products p on p.id = g.product_id
    join orders o on o.id = g.order_id
    where lower(g.buyer_email) = ${email} and not g.revoked
    order by g.created_at desc`;

  return (
    <main className="container narrow">
      <h1>Mes achats</h1>
      {grants.length === 0 ? (
        <p>Aucun achat trouvé pour {email}. Vérifie que tu es connecté avec l'adresse utilisée au moment de l'achat.</p>
      ) : (
        <ul>
          {grants.map((g) => (
            <li key={g.id}>
              <b>{g.title}</b>{" "}
              {g.type === "course" && <Link href={`/formation/${g.product_id}`}>Ouvrir la formation</Link>}
              {" · "}
              <Link href={`/merci/${g.reference}`}>Fichiers et reçu</Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
