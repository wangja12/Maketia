"use client";
// Espace créateur : menu à gauche sur ordinateur ; sur téléphone, barre du haut (logo, bouton « Produit »)
// et barre du bas à 5 onglets. Une seule action principale par écran.
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import {
  FaBoxOpen, FaBullhorn, FaEllipsis, FaGear, FaHandshake, FaHouse, FaPlus, FaReceipt, FaRightFromBracket, FaStore,
} from "react-icons/fa6";
import { Logo } from "@/components/landing/Art.tsx";

const BASE = "/tableau-de-bord";

type Item = { href: string; label: string; icon: typeof FaHouse; exact?: boolean };

const MAIN: Item[] = [
  { href: BASE, label: "Accueil", icon: FaHouse, exact: true },
  { href: `${BASE}/ventes`, label: "Ventes", icon: FaReceipt },
  { href: `${BASE}/produits`, label: "Produits", icon: FaBoxOpen },
  { href: `${BASE}/marketing`, label: "Marketing", icon: FaBullhorn },
];
const SIDE_MORE: Item[] = [
  { href: `${BASE}/affiliation`, label: "Affiliation", icon: FaHandshake },
  { href: `${BASE}/reglages`, label: "Réglages", icon: FaGear },
];

function isOn(path: string, href: string, exact?: boolean) {
  if (exact) return path === href;
  // Une fiche produit et « Nouveau produit » sont sous « Produits ».
  if (href === `${BASE}/produits`) return path.startsWith(href);
  return path === href || path.startsWith(href + "/");
}

export function DashShell({ email, name, shopUrl, children, preview }: { email: string; name: string; shopUrl: string | null; children: ReactNode; preview?: string }) {
  const path = usePathname() ?? BASE;
  const here = preview ?? path;
  const plusOn = SIDE_MORE.some((i) => isOn(here, i.href)) || here === `${BASE}/plus`;
  return (
    <div className="ds">
      <aside className="ds-side" aria-label="Menu">
        <div className="ds-brand"><Logo href={BASE} size={26} /></div>
        <Link href={`${BASE}/produits/nouveau`} className="button ds-new"><FaPlus aria-hidden /> Ajouter un produit</Link>
        <nav className="ds-nav">
          {[...MAIN, ...SIDE_MORE].map((i) => (
            <Link key={i.href} href={i.href} className={isOn(here, i.href, i.exact) ? "on" : undefined} aria-current={isOn(here, i.href, i.exact) ? "page" : undefined}>
              <i.icon aria-hidden /> {i.label}
            </Link>
          ))}
        </nav>
        <div className="ds-side-foot">
          {shopUrl && <a href={shopUrl} target="_blank" rel="noreferrer"><FaStore aria-hidden /> Voir ma boutique</a>}
          <p className="small muted ds-who" title={email}>{name}</p>
          <form action="/auth/deconnexion" method="post">
            <button type="submit" className="ds-logout"><FaRightFromBracket aria-hidden /> Se déconnecter</button>
          </form>
        </div>
      </aside>

      <header className="ds-top">
        <Logo href={BASE} size={24} />
        <Link href={`${BASE}/produits/nouveau`} className="button ds-top-new"><FaPlus aria-hidden /> Produit</Link>
      </header>

      <main className="ds-main">
        <div className="ds-desk-bar">
          {shopUrl && <a href={shopUrl} target="_blank" rel="noreferrer" className="button secondary ds-small-btn"><FaStore aria-hidden /> Voir ma boutique</a>}
        </div>
        <div className="ds-page">{children}</div>
      </main>

      <nav className="ds-tabs" aria-label="Menu principal">
        {MAIN.map((i) => {
          const on = isOn(here, i.href, i.exact);
          return (
            <Link key={i.href} href={i.href} className={on ? "on" : undefined} aria-current={on ? "page" : undefined}>
              <i.icon aria-hidden /><span>{i.label}</span>
            </Link>
          );
        })}
        <Link href={`${BASE}/plus`} className={plusOn ? "on" : undefined} aria-current={plusOn ? "page" : undefined}>
          <FaEllipsis aria-hidden /><span>Plus</span>
        </Link>
      </nav>
    </div>
  );
}
