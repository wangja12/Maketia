"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/tableau-de-bord", label: "Mes produits", exact: true },
  { href: "/tableau-de-bord/produits/nouveau", label: "Nouveau produit", exact: true },
  { href: "/tableau-de-bord/affiliation", label: "Affiliation", exact: false },
  { href: "/tableau-de-bord/reglages", label: "Réglages", exact: false },
];

export function AppNav() {
  const path = usePathname();
  return (
    <>
      {ITEMS.map((it) => {
        const on = it.exact ? path === it.href : path.startsWith(it.href);
        return <Link key={it.href} href={it.href} className={`item${on ? " on" : ""}`}>{it.label}</Link>;
      })}
    </>
  );
}
