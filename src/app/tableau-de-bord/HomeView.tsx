// Accueil de l'espace créateur. Même logique que les grands outils de vente (salutation, raccourcis, chiffres clés,
// produits et ventes récentes), avec ce qui est propre à Maketia : une seule « prochaine étape » calculée sur les vrais
// chiffres, en tête. Aucune donnée inventée : un compte neuf voit des zéros réels et ses premières étapes.
import Link from "next/link";
import { FaArrowRight, FaBookOpen, FaCheck, FaChevronRight, FaCompass, FaLightbulb, FaMoneyBillWave, FaReceipt, FaRobot, FaStore, FaTag, FaUsers } from "react-icons/fa6";
import { formatXof } from "@/lib/core/money.ts";
import { ago } from "@/lib/core/ago.ts";
import type { NextAction } from "@/lib/core/next-action.ts";

export interface TopProduct { id: string; title: string; status: string; price: number; sales: number; amount: number }

export interface StartStep { key: string; label: string; hint: string; done: boolean; href: string }

export interface RecentSale { id: string; title: string; amount: number; paidAt: string }

export interface HomeData {
  greeting: string;
  name: string;
  payoutReady: boolean;
  totalRevenue: number;
  revenue7: number;
  clients: number;
  shopUrl: string | null;
  decisions: { id: string; message: string }[];
  actions?: NextAction[];
  steps?: StartStep[];
  top: TopProduct[];
  recent?: RecentSale[];
  hasProducts: boolean;
  decisionForm?: (p: { id: string; message: string }) => React.ReactNode;
}

function subline(d: HomeData): string {
  if (!d.hasProducts) return "Ton espace est prêt. Commence par ton premier produit : Maketia écrit la page de vente.";
  if (d.revenue7 > 0) return `Cette semaine, tu as vendu pour ${formatXof(d.revenue7)}.`;
  if (d.totalRevenue > 0) return "Pas de vente cette semaine pour l'instant. Voici ce qui peut aider.";
  return "Tes produits sont là. Il reste à les faire voir.";
}

export function HomeView(d: HomeData) {
  const steps = d.steps && d.steps.some((s) => !s.done) ? d.steps : null;
  const first = !d.hasProducts
    ? { key: "first", title: "Ton premier produit en quelques minutes", why: "Dis ce que tu vends et pour qui. Maketia écrit la page, tu relis, tu publies et tu partages le lien.", href: "/tableau-de-bord/produits/nouveau", cta: "Ajouter mon premier produit" }
    : d.actions && d.actions[0] ? { ...d.actions[0], cta: "Y aller" } : null;
  const more = d.hasProducts && d.actions ? d.actions.slice(1) : [];
  return (
    <>
      <header className="ds-greet">
        <h1 className="ds-hello">{d.greeting} {d.name}</h1>
        <p className="muted">{subline(d)}</p>
      </header>

      <div className="ds-actions">
        {d.hasProducts && <Link href="/tableau-de-bord/marketing?outil=codes" className="ds-action"><FaTag aria-hidden /> Créer un code promo</Link>}
        {d.shopUrl
          ? <a href={d.shopUrl} target="_blank" rel="noreferrer" className="ds-action"><FaStore aria-hidden /> Voir ma boutique</a>
          : <Link href="/tableau-de-bord/reglages" className="ds-action"><FaStore aria-hidden /> Créer ma boutique</Link>}
        <Link href="/ia" className="ds-action"><FaRobot aria-hidden /> Piloter avec ton IA</Link>
        <Link href="/tableau-de-bord/ventes" className="ds-action"><FaReceipt aria-hidden /> Mes ventes</Link>
      </div>

      {first && (
        <Link href={first.href} className="ds-hero">
          <span className="ds-hero-tag">{d.hasProducts ? "Ta prochaine étape" : "Pour commencer"}</span>
          <b>{first.title}</b>
          <span className="ds-hero-why">{first.why}</span>
          <span className="ds-hero-cta">{first.cta} <FaArrowRight aria-hidden /></span>
        </Link>
      )}

      <div className="ds-stats">
        <div className="ds-stat"><FaMoneyBillWave aria-hidden /><b>{formatXof(d.totalRevenue)}</b><span>Total des ventes</span></div>
        <div className="ds-stat"><FaReceipt aria-hidden /><b>{formatXof(d.revenue7)}</b><span>7 derniers jours</span></div>
        <div className="ds-stat"><FaUsers aria-hidden /><b>{d.clients}</b><span>Client{d.clients > 1 ? "s" : ""}</span></div>
      </div>

      {steps && <StartChecklist steps={steps} />}

      {!d.payoutReady && !steps && (
        <Link href="/tableau-de-bord/reglages" className="ds-alert">
          <span>Ajoute ton numéro Mobile Money pour encaisser tes ventes. Ça prend une minute.</span>
          <FaChevronRight aria-hidden />
        </Link>
      )}

      {d.decisions.length > 0 && (
        <section className="ds-block">
          <h2>À décider</h2>
          {d.decisions.map((p) => <div key={p.id} className="ds-decision">{d.decisionForm ? d.decisionForm(p) : <p>{p.message}</p>}</div>)}
        </section>
      )}

      {more.length > 0 && (
        <section className="ds-block">
          <h2>Ensuite</h2>
          <ul className="ds-list">
            {more.map((a) => (
              <li key={a.key}>
                <Link href={a.href} className="ds-row">
                  <span className="ds-row-main"><b>{a.title}</b><span className="small muted">{a.why}</span></span>
                  <FaChevronRight aria-hidden className="ds-row-go" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {d.hasProducts && (
        <div className="ds-two">
          <section className="ds-block">
            <div className="ds-block-head">
              <div>
                <h2>Produits les plus vendus</h2>
                <p className="small muted">Classés par montant vendu</p>
              </div>
              <Link href="/tableau-de-bord/produits" className="button secondary ds-small-btn">Voir tout</Link>
            </div>
            {d.top.length === 0 || d.top.every((p) => p.sales === 0) ? (
              <p className="ds-empty-line muted">Pas encore de vente. Partage le lien de ta page sur WhatsApp, TikTok ou Facebook.</p>
            ) : (
              <ul className="ds-list">
                {d.top.filter((p) => p.sales > 0).map((p) => (
                  <li key={p.id}>
                    <Link href={`/tableau-de-bord/produits/${p.id}`} className="ds-row">
                      <span className="ds-thumb" aria-hidden>{p.title.slice(0, 1).toUpperCase()}</span>
                      <span className="ds-row-main"><b>{p.title}</b><span className="small muted">{formatXof(p.price)}</span></span>
                      <span className="ds-row-end"><b>{formatXof(p.amount)}</b><span className="small muted">{p.sales} vente{p.sales > 1 ? "s" : ""}</span></span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {d.recent && d.recent.length > 0 && (
            <section className="ds-block">
              <div className="ds-block-head">
                <div>
                  <h2>Dernières ventes</h2>
                  <p className="small muted">Payées et confirmées</p>
                </div>
                <Link href="/tableau-de-bord/ventes" className="button secondary ds-small-btn">Voir tout</Link>
              </div>
              <ul className="ds-list">
                {d.recent.map((r) => (
                  <li key={r.id}>
                    <Link href={`/tableau-de-bord/ventes/${r.id}`} className="ds-row">
                      <span className="ds-row-main"><b>{r.title}</b><span className="small muted">{ago(r.paidAt)}</span></span>
                      <span className="ds-amount"><b>{formatXof(r.amount)}</b></span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
      <LearnCards />
    </>
  );
}

function StartChecklist({ steps }: { steps: StartStep[] }) {
  const done = steps.filter((s) => s.done).length;
  return (
    <section className="ds-start">
      <div className="ds-start-head">
        <div>
          <h2>Bien démarrer</h2>
          <p className="small muted">{done} étape{done > 1 ? "s" : ""} sur {steps.length}</p>
        </div>
        <div className="ds-progress" role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={done} aria-label="Progression">
          <span style={{ width: `${Math.round((done / steps.length) * 100)}%` }} />
        </div>
      </div>
      <ol className="ds-steps">
        {steps.map((s) => (
          <li key={s.key} className={s.done ? "done" : undefined}>
            <Link href={s.href}>
              <span className="ds-step-dot" aria-hidden>{s.done ? <FaCheck /> : null}</span>
              <span className="ds-row-main"><b>{s.label}</b>{!s.done && <span className="small muted">{s.hint}</span>}</span>
              {!s.done && <FaChevronRight aria-hidden className="ds-row-go" />}
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

const LEARN = [
  { href: "/ressources", icon: FaBookOpen, title: "Ressources gratuites", text: "Guides et modèles pour ton premier produit." },
  { href: "/astuces", icon: FaLightbulb, title: "Astuces", text: "Pas-à-pas concrets pour vendre plus." },
  { href: "/ia", icon: FaRobot, title: "Piloter avec ton IA", text: "Brancher Claude ou ChatGPT à ton compte." },
  { href: "/decouvrir", icon: FaCompass, title: "Découvrir", text: "Ce que vendent les autres créateurs." },
];

function LearnCards() {
  return (
    <section className="ds-block">
      <h2>Apprendre et s'inspirer</h2>
      <div className="ds-learn">
        {LEARN.map((l) => (
          <Link key={l.href} href={l.href} className="ds-learn-card">
            <span className="ds-learn-ico" aria-hidden><l.icon /></span>
            <b>{l.title}</b>
            <span className="small muted">{l.text}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

export function ProductRow({ p }: { p: { id: string; title: string; status: string; price: number; sales: number } }) {
  const status = p.status === "published" ? "Publié" : p.status === "draft" ? "Brouillon" : "Archivé";
  return (
    <li>
      <Link href={`/tableau-de-bord/produits/${p.id}`} className="ds-row">
        <span className="ds-thumb" aria-hidden>{p.title.slice(0, 1).toUpperCase()}</span>
        <span className="ds-row-main">
          <b>{p.title}</b>
          <span className="small muted">{formatXof(p.price)} · {p.sales} vente{p.sales > 1 ? "s" : ""}</span>
        </span>
        <span className={`ds-pill${p.status === "published" ? " ok" : ""}`}>{status}</span>
      </Link>
    </li>
  );
}
