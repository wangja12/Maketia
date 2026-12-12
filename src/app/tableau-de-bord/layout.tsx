import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server.ts";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) redirect("/connexion?next=/tableau-de-bord");
  return (
    <>
      <nav className="top">
        <Link className="brand" href="/tableau-de-bord">Maketia</Link>
        <Link href="/tableau-de-bord">Mes produits</Link>
        <Link href="/tableau-de-bord/produits/nouveau">Nouveau produit</Link>
        <Link href="/tableau-de-bord/reglages">Réglages</Link>
        <span className="muted small" style={{ marginLeft: "auto" }}>{user.email}</span>
      </nav>
      <main className="container">{children}</main>
    </>
  );
}
