import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server.ts";
import { adminClient } from "@/lib/supabase/admin.ts";

export default async function MyPurchases() {
  const user = await currentUser();
  if (!user?.email) redirect("/connexion?next=/mes-achats");
  const email = user.email.toLowerCase();
  // L'e-mail vient de la session vérifiée : on ne montre que les accès liés à cette adresse.
  const { data: grants } = await adminClient()
    .from("access_grants")
    .select("id, product_id, created_at, products(title, type), orders(reference)")
    .eq("buyer_email", email)
    .eq("revoked", false)
    .order("created_at", { ascending: false });

  return (
    <main className="container narrow">
      <h1>Mes achats</h1>
      {(grants ?? []).length === 0 ? (
        <p>Aucun achat trouvé pour {email}. Vérifie que tu es connecté avec l'adresse utilisée au moment de l'achat.</p>
      ) : (
        <ul>
          {(grants ?? []).map((g) => {
            const product = (Array.isArray(g.products) ? g.products[0] : g.products) as { title: string; type: string } | null;
            const order = (Array.isArray(g.orders) ? g.orders[0] : g.orders) as { reference: string } | null;
            return (
              <li key={g.id}>
                <b>{product?.title}</b>{" "}
                {product?.type === "course" && <Link href={`/formation/${g.product_id}`}>Ouvrir la formation</Link>}
                {order && <> · <Link href={`/merci/${order.reference}`}>Fichiers et reçu</Link></>}
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
