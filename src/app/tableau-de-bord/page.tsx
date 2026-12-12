import Link from "next/link";
import { serverClient } from "@/lib/supabase/server.ts";
import { formatXof } from "@/lib/core/money.ts";
import { answerProposal } from "./actions.ts";

export default async function Dashboard() {
  const supabase = await serverClient();
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const { data: auth } = await supabase.auth.getUser();
  const [{ data: products }, { data: orders }, { data: proposals }, { data: profile }] = await Promise.all([
    supabase.from("products").select("id, title, type, status, price_xof, slug").order("created_at", { ascending: false }),
    supabase.from("orders").select("product_id, amount_xof, commission_xof, status").eq("status", "paid").gte("created_at", since),
    supabase.from("proposals").select("id, message, created_at").eq("status", "pending").order("created_at", { ascending: false }),
    supabase.from("profiles").select("payout_status").eq("id", auth.user!.id).single(),
  ]);
  const paid = orders ?? [];
  const revenue = paid.reduce((s, o) => s + o.amount_xof, 0);
  const commission = paid.reduce((s, o) => s + (o.commission_xof ?? 0), 0);

  return (
    <>
      <h1>Mes produits</h1>
      {profile?.payout_status !== "active" && (
        <p className="notice">
          Pour encaisser tes ventes, donne ton numéro Mobile Money dans <Link href="/tableau-de-bord/reglages">Réglages</Link>. Ça prend une minute.
        </p>
      )}
      <div className="grid">
        <div className="stat"><span className="muted small">Ventes sur 30 jours</span><b>{paid.length}</b></div>
        <div className="stat"><span className="muted small">Chiffre d'affaires</span><b>{formatXof(revenue)}</b></div>
        <div className="stat"><span className="muted small">Commission Maketia</span><b>{formatXof(commission)}</b></div>
      </div>

      {(proposals ?? []).length > 0 && (
        <div className="card">
          <h2>Décisions à prendre</h2>
          {(proposals ?? []).map((p) => (
            <div key={p.id} style={{ borderBottom: "1px solid var(--border)", padding: "10px 0" }}>
              <p>{p.message}</p>
              <div className="row">
                <form action={answerProposal}>
                  <input type="hidden" name="id" value={p.id} />
                  <input type="hidden" name="decision" value="yes" />
                  <button type="submit">Oui, applique</button>
                </form>
                <form action={answerProposal}>
                  <input type="hidden" name="id" value={p.id} />
                  <input type="hidden" name="decision" value="no" />
                  <button type="submit" className="secondary">Non</button>
                </form>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="card">
        {(products ?? []).length === 0 ? (
          <p>
            Aucun produit pour l'instant. <Link href="/tableau-de-bord/produits/nouveau">Crée ton premier produit</Link>.
          </p>
        ) : (
          <table>
            <thead>
              <tr><th>Produit</th><th>Prix</th><th>Ventes 30 j</th><th>Statut</th></tr>
            </thead>
            <tbody>
              {(products ?? []).map((p) => {
                const n = paid.filter((o) => o.product_id === p.id).length;
                return (
                  <tr key={p.id}>
                    <td><Link href={`/tableau-de-bord/produits/${p.id}`}>{p.title}</Link> <span className="muted small">{p.type === "course" ? "formation" : "fichier"}</span></td>
                    <td>{formatXof(p.price_xof)}</td>
                    <td>{n}</td>
                    <td><span className={`badge ${p.status === "published" ? "ok" : ""}`}>{p.status === "published" ? "en ligne" : p.status === "draft" ? "brouillon" : "archivé"}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
