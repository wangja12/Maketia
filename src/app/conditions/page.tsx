import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter.tsx";
import { SiteHeader } from "@/components/landing/SiteHeader.tsx";

export const metadata = { title: "Conditions d'utilisation · Maketia" };

export default function Conditions() {
  return (
    <>
      <SiteHeader />
      <main className="container narrow">
        <p><Link href="/">← Maketia</Link></p>
        <h1>Conditions d'utilisation</h1>
        <p className="notice">Version de travail, à faire relire par un juriste avant l'ouverture publique.</p>
        <h2>1. Le service</h2>
        <p>Maketia permet à des créateurs de vendre des produits numériques et des formations en ligne, et à des acheteurs d'y accéder après paiement.</p>
        <h2>2. Paiements</h2>
        <p>
          Les paiements sont traités par un prestataire de paiement spécialisé (GeniusPay, ou Paystack selon le cas). Maketia ne conserve aucune donnée de carte bancaire.
          La part du créateur lui est versée par le prestataire de paiement sur le compte Mobile Money qu'il a indiqué. Maketia perçoit une
          commission de 7 % sur chaque vente, sauf conditions particulières.
        </p>
        <h2>3. Responsabilité des créateurs</h2>
        <p>
          Le créateur est seul responsable des produits qu'il vend et des textes qu'il publie, y compris ceux rédigés avec l'aide de l'IA.
          Il s'engage à ne publier ni témoignage inventé, ni promesse de gain, ni contenu dont il ne détient pas les droits.
        </p>
        <h2>4. Accès des acheteurs</h2>
        <p>
          L'acheteur reçoit un accès personnel. Le partage ou la revente des contenus est interdit. Les liens de téléchargement expirent et le
          nombre de téléchargements est limité.
        </p>
        <h2>5. Remboursements</h2>
        <p>Chaque créateur indique sa garantie sur sa page de vente. Les demandes de remboursement s'adressent au créateur.</p>
        <h2>6. Contact</h2>
        <p>Pour toute question, écris au support indiqué dans ton e-mail de confirmation.</p>
      </main>
      <SiteFooter />
    </>
  );
}
