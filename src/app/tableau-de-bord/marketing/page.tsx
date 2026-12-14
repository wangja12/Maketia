import Link from "next/link";
import { FaBullhorn, FaChevronRight, FaClock, FaDoorOpen, FaEnvelope, FaHandshake, FaLink, FaPercent, FaTag } from "react-icons/fa6";
import { currentUser } from "@/lib/auth/index.ts";
import { q } from "@/lib/db/index.ts";

export const metadata = { title: "Marketing" };

// Chaque outil se règle produit par produit : on choisit l'outil, puis le produit.
const TOOLS = [
  { key: "promo", icon: FaPercent, title: "Prix promo et compte à rebours", text: "Un prix barré jusqu'à une date, avec une bannière en haut de ta page.", anchor: "vendre-plus" },
  { key: "codes", icon: FaTag, title: "Codes promo", text: "Un code à donner à tes clients ou à ta communauté.", anchor: "codes-promo" },
  { key: "depart", icon: FaDoorOpen, title: "Offre avant de partir", text: "Un produit moins cher proposé au visiteur qui s'en va sans acheter.", anchor: "offres-maketia" },
  { key: "offres", icon: FaBullhorn, title: "Offres en plus", text: "Un ajout au paiement et une offre juste après l'achat.", anchor: "offres" },
  { key: "messages", icon: FaEnvelope, title: "Messages automatiques", text: "Des e-mails envoyés tout seuls après un achat ou un paiement non terminé.", anchor: "vendre-plus" },
  { key: "liens", icon: FaLink, title: "Liens de campagne", text: "Un lien par pub ou par réseau, pour voir lequel vend le plus.", anchor: "vendre-plus" },
  { key: "places", icon: FaClock, title: "Places limitées", text: "Un nombre de places, et le vrai nombre de ventes affiché.", anchor: "vendre-plus" },
];

export default async function Marketing({ searchParams }: { searchParams: Promise<{ outil?: string }> }) {
  const user = (await currentUser())!;
  const sp = await searchParams;
  const tool = TOOLS.find((t) => t.key === sp.outil);

  if (tool) {
    const products = await q<{ id: string; title: string; status: string }>`
      select id, title, status from products where creator_id = ${user.id} and status <> 'archived' order by created_at desc`;
    return (
      <>
        <p className="small"><Link href="/tableau-de-bord/marketing">← Marketing</Link></p>
        <h1 className="ds-h1">{tool.title}</h1>
        <p className="muted">Pour quel produit ?</p>
        {products.length === 0 ? (
          <p className="ds-empty-line muted">Ajoute d'abord un produit.</p>
        ) : (
          <ul className="ds-list">
            {products.map((p) => (
              <li key={p.id}>
                <Link href={`/tableau-de-bord/produits/${p.id}#${tool.anchor}`} className="ds-row">
                  <span className="ds-row-main"><b>{p.title}</b><span className="small muted">{p.status === "published" ? "En ligne" : "Brouillon"}</span></span>
                  <FaChevronRight aria-hidden className="ds-row-go" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </>
    );
  }

  return (
    <>
      <h1 className="ds-h1">Marketing</h1>
      <p className="muted ds-lead">Des outils simples pour vendre plus, à régler produit par produit.</p>
      <div className="ds-tools">
        {TOOLS.map((t) => (
          <Link key={t.key} href={`?outil=${t.key}`} className="ds-tool">
            <t.icon aria-hidden className="ds-tool-ico" />
            <span><b>{t.title}</b><span className="small muted">{t.text}</span></span>
            <FaChevronRight aria-hidden className="ds-row-go" />
          </Link>
        ))}
        <Link href="/tableau-de-bord/affiliation" className="ds-tool">
          <FaHandshake aria-hidden className="ds-tool-ico" />
          <span><b>Affiliation</b><span className="small muted">D'autres personnes vendent pour toi contre une part.</span></span>
          <FaChevronRight aria-hidden className="ds-row-go" />
        </Link>
      </div>
    </>
  );
}
