// Accueil de l'espace créateur, sur le modèle de Chariow en plus simple : salutation, raccourcis, trois chiffres,
// produits les plus vendus. Aucune donnée inventée : un compte sans produit voit seulement l'invitation à en ajouter un.
import Link from "next/link";
import { FaBookOpen, FaBoxOpen, FaCheck, FaChevronRight, FaCirclePlus, FaCompass, FaLightbulb, FaMoneyBillWave, FaReceipt, FaRobot, FaStore, FaTag, FaUsers } from "react-icons/fa6";
import { formatXof } from "@/lib/core/money.ts";
import type { NextAction } from "@/lib/core/next-action.ts";

export interface TopProduct { id: string; title: string; status: string; price: number; sales: number; amount: number }

export interface StartStep { key: string; label: string; hint: string; done: boolean; href: string }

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
  hasProducts: boolean;
  decisionForm?: (p: { id: string; message: string }) => React.ReactNode;
}

export function HomeView(d: HomeData) {
  return (
    <>
      <h1 className="ds-hello">{d.greeting} {d.name}</h1>
      <div className="ds-actions">
        {d.hasProducts && <Link href="/tableau-de-bord/produits/nouveau" className="ds-action"><FaCirclePlus aria-hidden /> Ajouter un produit</Link>}
        {d.hasProducts && <Link href="/tableau-de-bord/marketing?outil=codes" className="ds-action"><FaTag aria-hidden /> Créer un code promo</Link>}
        {d.shopUrl && <a href={d.shopUrl} target="_blank" rel="noreferrer" className="ds-action"><FaStore aria-hidden /> Voir ma boutique</a>}
      </div>

      {!d.payoutReady && !(d.steps && d.steps.some((s) => !s.done)) && (
        <Link href="/tableau-de-bord/reglages" className="ds-alert">
          <span>Ajoute ton numéro Mobile Money pour encaisser tes ventes. Ça prend une minute.</span>
          <FaChevronRight aria-hidden />
        </Link>
      )}

      {d.steps && d.steps.some((s) => !s.done) && <StartChecklist steps={d.steps} />}

      {!d.hasProducts ? (d.steps ? null : (
        <section className="ds-empty">
          <FaBoxOpen aria-hidden className="ds-empty-ico" />
          <h2>Tu n'as pas encore de produit</h2>
          <p className="muted">Dis ce que tu vends et pour qui : Maketia écrit ta page de vente, tu n'as plus qu'à partager le lien.</p>
          <Link href="/tableau-de-bord/produits/nouveau" className="button">Ajouter mon premier produit</Link>
        </section>
      )) : (
        <>
          <div className="ds-stats">
            <div className="ds-stat"><FaMoneyBillWave aria-hidden /><b>{formatXof(d.totalRevenue)}</b><span>Total des ventes</span></div>
            <div className="ds-stat"><FaReceipt aria-hidden /><b>{formatXof(d.revenue7)}</b><span>7 derniers jours</span></div>
            <div className="ds-stat"><FaUsers aria-hidden /><b>{d.clients}</b><span>Clients</span></div>
          </div>

          {d.actions && d.actions.length > 0 && (
            <section className="ds-block">
              <h2>Prochaine action</h2>
              <p className="small muted">Calculé sur tes vrais chiffres. Rien ne change sans toi.</p>
              <ul className="ds-list">
                {d.actions.map((a) => (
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

          {d.decisions.length > 0 && (
            <section className="ds-block">
              <h2>À décider</h2>
              {d.decisions.map((p) => <div key={p.id} className="ds-decision">{d.decisionForm ? d.decisionForm(p) : <p>{p.message}</p>}</div>)}
            </section>
          )}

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
        </>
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
