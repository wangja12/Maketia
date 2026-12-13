import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth/index.ts";
import { Logo } from "@/components/landing/Art.tsx";
import { AppNav } from "./AppNav.tsx";

export const metadata = { title: { default: "Tableau de bord", template: "%s · Maketia" }, robots: { index: false, follow: false } };

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) return redirect("/connexion?next=/tableau-de-bord");
  const initial = (user.email[0] ?? "M").toUpperCase();
  return (
    <>
      <nav className="appbar">
        <Logo href="/tableau-de-bord" size={30} />
        <AppNav />
        <span className="who">
          <span className="muted small hide-sm">{user.email}</span>
          <span className="avatar" aria-hidden="true">{initial}</span>
          <form action="/auth/deconnexion" method="post">
            <button type="submit" className="link small">Se déconnecter</button>
          </form>
        </span>
      </nav>
      <div className="app-main"><main className="container">{children}</main></div>
    </>
  );
}
