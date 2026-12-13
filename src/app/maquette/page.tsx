import type { Metadata } from "next";
import { SiteHeader } from "@/components/landing/SiteHeader.tsx";
import { SiteFooter } from "@/components/SiteFooter.tsx";
import { PageRenderer } from "@/components/page/PageRenderer.tsx";
import { PageEditor } from "@/components/page/PageEditor.tsx";
import { ANGLES } from "@/lib/core/salespage.ts";
import { designFromTemplate, pickTemplate, themeById, EMOTIONS, TEMPLATES, THEMES } from "@/lib/core/design.ts";
import { EXEMPLES, EXEMPLE_OFFRES, EXEMPLE_PRODUIT, photoExemple } from "./exemples.ts";
import { OffersDemo, WhichPage } from "./MaquetteClient.tsx";

export const metadata: Metadata = {
  title: "Maquette des pages de vente",
  description: "Une offre, six pages de vente différentes : aperçu des modèles, de l'éditeur visuel et des offres proposées par l'IA.",
  robots: { index: false, follow: true },
};

const LABELS = ["A", "B", "C", "D", "E", "F"];

export default function MaquettePage() {
  const pages = EXEMPLES.map((e, i) => {
    const t = pickTemplate(e.angle, 0);
    return { ...e, label: LABELS[i], template: t, design: { ...designFromTemplate(t), heroImage: photoExemple(e.angle) } };
  });
  const first = pages[0];

  return (
    <>
      <SiteHeader />
      <main>
        <section className="mq-hero">
          <h1>Une offre, six pages totalement différentes</h1>
          <p>
            Maquette de travail. Le produit « {EXEMPLE_PRODUIT.title} » est un exemple : ses six pages sont écrites à la main
            pour montrer le rendu, chacune avec son angle, son émotion et son propre modèle visuel. Les photos sont des images
            libres de droits : dans Maketia, tu mets ta propre photo.
          </p>
          <nav className="mq-steps" aria-label="Étapes de la maquette">
            <a href="#pages">1. Les pages</a>
            <a href="#editeur">2. L'éditeur visuel</a>
            <a href="#lien">3. Un seul lien</a>
            <a href="#offres">4. Bump et upsell</a>
            <a href="#ensuite">5. Ce qui vient ensuite</a>
          </nav>
        </section>

        <section className="mq-sec" id="pages">
          <h2>1. Six angles, six modèles, côte à côte</h2>
          <p className="lead">
            Fais défiler chaque téléphone pour voir la page entière. Dans Maketia, l'IA écrit les textes et choisit le modèle qui va
            avec l'émotion de l'angle ; tu choisis combien de pages créer, de une à six.
          </p>
          <div className="phone-row">
            {pages.map((p) => (
              <div className="phone-col" key={p.label}>
                <div className="phone-cap">
                  <b>{p.label} · {ANGLES[p.angle].label}</b>
                  <span>{EMOTIONS[p.angle].emotion}</span>
                </div>
                <div className="phone">
                  <div className="phone-screen">
                    <div className="phone-notch"><span /></div>
                    <PageRenderer content={p.content} design={p.design} product={EXEMPLE_PRODUIT} />
                  </div>
                </div>
                <span className="small muted">Modèle « {p.template.name} » · {themeById(p.template.themeId).mood}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="mq-sec" id="editeur">
          <h2>2. L'éditeur visuel</h2>
          <p className="lead">
            Clique sur un texte dans le téléphone pour l'écrire directement. Dans le panneau : changer de modèle, de couleur, ajouter une
            image, monter, descendre ou masquer un bloc, et demander à l'IA de réécrire un texte.
          </p>
          <PageEditor product={EXEMPLE_PRODUIT} angle={first.angle} initialContent={first.content} initialDesign={first.design} demo draftKey="maquette" />
        </section>

        <section className="mq-sec" id="lien">
          <h2>3. Un seul lien pour toutes les pages</h2>
          <p className="lead">
            Tu mets un seul lien dans ta publicité. Maketia partage les visiteurs entre les pages, et une personne qui revient retrouve
            la même page, pour que les chiffres restent justes.
          </p>
          <WhichPage pages={pages.map((p) => ({ label: p.label, angle: p.angle }))} />
          <p className="small muted" style={{ margin: "0 0 8px" }}>Affichage du tableau de bord, avec des chiffres fictifs :</p>
          <div style={{ overflowX: "auto" }}>
            <table className="mq-table">
              <thead>
                <tr><th>Page</th><th>Visiteurs</th><th>Ventes</th><th>Conversion</th><th>Revenu</th><th>Revenu par visiteur</th></tr>
              </thead>
              <tbody>
                {[
                  ["A · Problème", 412, 14, 70000],
                  ["B · Transformation", 398, 9, 45000],
                  ["C · Démonstration", 405, 11, 55000],
                ].map(([name, v, s, r], i) => (
                  <tr key={String(name)} className={i === 0 ? "best" : ""}>
                    <td>{name}</td>
                    <td>{v}</td>
                    <td>{s}</td>
                    <td>{((Number(s) / Number(v)) * 100).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %</td>
                    <td>{Number(r).toLocaleString("fr-FR")} FCFA</td>
                    <td>{Math.round(Number(r) / Number(v)).toLocaleString("fr-FR")} FCFA</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="small muted">
            Maketia ne déclare un gagnant qu'avec assez de visiteurs et de ventes pour que l'écart ne soit pas dû au hasard.
          </p>
        </section>

        <section className="mq-sec" id="offres">
          <h2>4. Bump et upsell proposés par l'IA</h2>
          <p className="lead">
            L'IA part de ce qui reste difficile pour l'acheteur une fois le produit en main, et propose deux offres. Rien n'est mis en
            ligne avant que tu valides. Exemple écrit à la main pour la maquette :
          </p>
          <OffersDemo initial={EXEMPLE_OFFRES} productPrice={EXEMPLE_PRODUIT.priceXof} />
        </section>

        <section className="mq-sec" id="ensuite">
          <h2>5. Ce qui vient ensuite</h2>
          <p className="lead">
            Les pages, l'éditeur et les modèles utilisent un seul format décrit en JSON. Ce même format servira aux trois usages.
          </p>
          <div className="mq-cards">
            <div className="mq-card">
              <h3>Modèles : {TEMPLATES.length} aujourd'hui</h3>
              <p>{THEMES.length} thèmes et 4 mises en page par angle. On ajoute des modèles au même format jusqu'à 100, puis 500.</p>
            </div>
            <div className="mq-card">
              <h3>Connexion à ton assistant IA (MCP)</h3>
              <p>Ton assistant lit ton produit, crée jusqu'à six pages et règle chaque bloc. Les pages en code libre passeront par un bac à sable.</p>
            </div>
            <div className="mq-card">
              <h3>Place de marché de modèles</h3>
              <p>Des créateurs dessinent un modèle et le vendent. L'acheteur l'importe : la structure reste, l'IA réécrit seulement les textes.</p>
            </div>
            <div className="mq-card">
              <h3>Upsell après paiement</h3>
              <p>L'offre validée s'affichera sur la page de remerciement, payable en un clic.</p>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
