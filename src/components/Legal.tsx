import type { ReactNode } from "react";
import { SiteFooter } from "./SiteFooter.tsx";
import { SiteHeader } from "./landing/SiteHeader.tsx";
import { MISE_A_JOUR } from "@/lib/legal.ts";

/** Valeur obligatoire : surlignée « À compléter » tant qu'elle manque. */
export function V({ v, hint }: { v: string | null; hint: string }) {
  return v ? <>{v}</> : <mark className="todo">À compléter : {hint}</mark>;
}

/** Ligne facultative : n'apparaît pas tant que la valeur manque. */
export function Opt({ label, v }: { label: string; v: string | null }) {
  return v ? <li>{label} : {v}</li> : null;
}

export function LegalPage({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <>
      <div className="header-wrap"><SiteHeader /></div>
      <main className="legal">
        <h1>{title}</h1>
        <p className="muted small">Dernière mise à jour : {MISE_A_JOUR}</p>
        <p className="notice small">Modèle adapté au droit ivoirien, à faire relire par un juriste avant l'ouverture publique.</p>
        {children}
      </main>
      <SiteFooter />
    </>
  );
}
