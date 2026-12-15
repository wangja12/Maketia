import Link from "next/link";
import { FaChevronRight, FaClipboardCheck, FaFileInvoiceDollar, FaGear, FaHandshake, FaRightFromBracket, FaRobot, FaStore, FaWallet } from "react-icons/fa6";
import { currentUser } from "@/lib/auth/index.ts";
import { one } from "@/lib/db/index.ts";

export const metadata = { title: "Plus" };

export default async function More() {
  const user = (await currentUser())!;
  const p = await one<{ shop_slug: string | null; is_platform_owner: boolean }>`select shop_slug, is_platform_owner from profiles where id = ${user.id}`;
  const items = [
    { href: "/tableau-de-bord/reglages", icon: FaWallet, title: "Recevoir mes gains", text: "Ton numéro Mobile Money." },
    { href: "/tableau-de-bord/releve", icon: FaFileInvoiceDollar, title: "Relevés de revenus", text: "Un relevé vérifiable de tes ventes, pour une banque ou le fisc." },
    { href: "/tableau-de-bord/affiliation", icon: FaHandshake, title: "Affiliation", text: "Vendre les produits des autres, ou les faire vendre." },
    { href: p?.shop_slug ? `/boutique/${p.shop_slug}` : "/tableau-de-bord/reglages", icon: FaStore, title: p?.shop_slug ? "Voir ma boutique" : "Créer ma boutique", text: "Tous tes produits sur une page." },
    { href: "/tableau-de-bord/reglages#ia", icon: FaRobot, title: "Ton IA", text: "Brancher Claude ou ChatGPT à ton compte." },
    { href: "/tableau-de-bord/reglages", icon: FaGear, title: "Réglages", text: "Profil, mot de passe, alertes, suivi des pubs." },
    ...(p?.is_platform_owner ? [{ href: "/tableau-de-bord/lancement", icon: FaClipboardCheck, title: "État du lancement", text: "Ce qui manque avant d'ouvrir Maketia. Visible par toi seul." }] : []),
  ];
  return (
    <>
      <h1 className="ds-h1">Plus</h1>
      <ul className="ds-list">
        {items.map((i) => (
          <li key={i.title}>
            <Link href={i.href} className="ds-row">
              <i.icon aria-hidden className="ds-tool-ico" />
              <span className="ds-row-main"><b>{i.title}</b><span className="small muted">{i.text}</span></span>
              <FaChevronRight aria-hidden className="ds-row-go" />
            </Link>
          </li>
        ))}
      </ul>
      <p className="small muted ds-who-line">Connecté avec {user.email}</p>
      <form action="/auth/deconnexion" method="post">
        <button type="submit" className="secondary ds-logout-wide"><FaRightFromBracket aria-hidden /> Se déconnecter</button>
      </form>
    </>
  );
}
