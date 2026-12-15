import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth/index.ts";
import { one } from "@/lib/db/index.ts";
import { DashShell } from "./DashShell.tsx";
import { avatarSrc } from "@/lib/core/avatar.ts";

export const metadata = { title: { default: "Tableau de bord", template: "%s · Maketia" }, robots: { index: false, follow: false } };

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) return redirect("/connexion?next=/tableau-de-bord");
  const p = await one<{
    display_name: string | null;
    shop_slug: string | null;
    avatar_path: string | null;
    avatar_updated_at: Date | string | null;
    google_picture_url: string | null;
  }>`select display_name, shop_slug, avatar_path, avatar_updated_at, google_picture_url from profiles where id = ${user.id}`;
  return (
    <DashShell email={user.email} name={p?.display_name || user.email} shopUrl={p?.shop_slug ? `/boutique/${p.shop_slug}` : null} avatar={avatarSrc(p ? { id: user.id, ...p } : null)}>
      {children}
    </DashShell>
  );
}
