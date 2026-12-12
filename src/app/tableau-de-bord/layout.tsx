import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth/index.ts";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) return redirect("/connexion?next=/tableau-de-bord");
  return (
    <>
      <nav className="top">
        <Link className="brand" href="/tableau-de-bord">Maketia</Link>
        <Link href="/tableau-de-bord">Mes produits</Link>
        <Link href="/tableau-de-bord/produits/nouveau">Nouveau produit</Link>
        <Link href="/tableau-de-bord/reglages">Réglages</Link>
        <span className="muted small" style={{ marginLeft: "auto" }}>{user.email}</span>
        <form action="/auth/deconnexion" method="post">
          <button type="submit" className="link small">Se déconnecter</button>
        </form>
      </nav>
      <main className="container">{children}</main>
    </>
  );
}
