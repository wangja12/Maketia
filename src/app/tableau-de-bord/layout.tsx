import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth/index.ts";
import { LogoMark } from "@/components/landing/Art.tsx";
import { AppNav } from "./AppNav.tsx";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) return redirect("/connexion?next=/tableau-de-bord");
  const initial = (user.email[0] ?? "M").toUpperCase();
  return (
    <>
      <nav className="appbar">
        <Link className="brand" href="/tableau-de-bord"><LogoMark size={30} /> Maketia</Link>
        <AppNav />
        <span className="who">
          <span className="muted small hide-sm">{user.email}</span>
          <span className="avatar" aria-hidden="true">{initial}</span>
          <form action="/auth/deconnexion" method="post">
            <button type="submit" className="link small">Se déconnecter</button>
          </form>
        </span>
      </nav>
      <main className="container">{children}</main>
    </>
  );
}
