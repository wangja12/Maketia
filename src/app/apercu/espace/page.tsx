// Aperçu interne de l'espace créateur avec des données d'exemple (pour les captures sur téléphone). 404 en production.
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Logo } from "@/components/landing/Art.tsx";
import { AppNav } from "../../tableau-de-bord/AppNav.tsx";
import { formatXof } from "@/lib/core/money.ts";

export const metadata: Metadata = { robots: { index: false, follow: false } };

const PRODUCTS = [
  { id: "1", title: "Excel facile en 7 jours", type: "file", status: "published", price_xof: 5000, sales: 12 },
  { id: "2", title: "Formation TikTok pour commerçants", type: "course", status: "published", price_xof: 15000, sales: 4 },
  { id: "3", title: "Pack de modèles de factures", type: "file", status: "draft", price_xof: 2000, sales: 0 },
];

export default async function ApercuEspace() {
  if (process.env.VERCEL_ENV === "production") notFound();
  return (
    <>
      <nav className="appbar">
        <Logo href="/apercu/espace" size={30} />
        <AppNav />
        <span className="who">
          <span className="muted small hide-sm">createur@exemple.com</span>
          <span className="avatar" aria-hidden="true">C</span>
          <button type="button" className="link small">Se déconnecter</button>
        </span>
      </nav>
      <div className="app-main"><main className="container">
        <h1>Mes produits</h1>
        <p className="notice">Pour encaisser tes ventes, donne ton numéro Mobile Money dans <Link href="#">Réglages</Link>. Ça prend une minute.</p>
        <div className="grid">
          <div className="stat"><span className="muted small">Ventes sur 30 jours</span><b>16</b></div>
          <div className="stat"><span className="muted small">Chiffre d'affaires</span><b>{formatXof(120000)}</b></div>
          <div className="stat"><span className="muted small">Commission Maketia</span><b>{formatXof(8400)}</b></div>
        </div>
        <div className="card">
          <table>
            <thead><tr><th>Produit</th><th>Prix</th><th>Ventes 30 j</th><th>Statut</th></tr></thead>
            <tbody>
              {PRODUCTS.map((p) => (
                <tr key={p.id}>
                  <td><Link href="#">{p.title}</Link> <span className="muted small">{p.type === "course" ? "formation" : "fichier"}</span></td>
                  <td>{formatXof(p.price_xof)}</td>
                  <td>{p.sales}</td>
                  <td><span className={`badge ${p.status === "published" ? "ok" : ""}`}>{p.status === "published" ? "en ligne" : "brouillon"}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main></div>
    </>
  );
}
