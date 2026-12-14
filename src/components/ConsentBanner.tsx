"use client";
// Bandeau de consentement : la mesure d'audience (Umami) et les pixels publicitaires ne se chargent qu'après « Accepter ».
// Le choix est gardé sur l'appareil ; le lien « Gérer les cookies » du pied de page rouvre le bandeau.

import Link from "next/link";
import { useEffect, useState } from "react";

const KEY = "mk_consent";
export type Consent = "all" | "essential";

export function readConsent(): Consent | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === "all" || v === "essential" ? v : null;
  } catch {
    return null;
  }
}

/** Vrai si le visiteur a refusé la mesure d'audience. */
export function measureRefused(): boolean {
  return readConsent() === "essential";
}

export function openConsent() {
  window.dispatchEvent(new Event("mk:consent-open"));
}

function loadUmami(url: string, id: string) {
  if (document.querySelector("script[data-website-id]")) return;
  const s = document.createElement("script");
  s.defer = true;
  s.src = url;
  s.dataset.websiteId = id;
  s.dataset.doNotTrack = "true";
  document.head.appendChild(s);
}

export function ConsentBanner({ umamiUrl, umamiId }: { umamiUrl: string | null; umamiId: string | null }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const c = readConsent();
    if (!c) setOpen(true);
    if (c === "all" && umamiUrl && umamiId) loadUmami(umamiUrl, umamiId);
    const reopen = () => setOpen(true);
    window.addEventListener("mk:consent-open", reopen);
    return () => window.removeEventListener("mk:consent-open", reopen);
  }, [umamiUrl, umamiId]);

  function choose(c: Consent) {
    try {
      localStorage.setItem(KEY, c);
    } catch {
      /* navigation privée : le bandeau reviendra à la prochaine visite */
    }
    setOpen(false);
    if (c === "all" && umamiUrl && umamiId) loadUmami(umamiUrl, umamiId);
    window.dispatchEvent(new CustomEvent("mk:consent", { detail: c }));
  }

  if (!open) return null;
  return (
    <div className="consent" role="dialog" aria-live="polite" aria-label="Cookies et mesure d'audience">
      <p>
        Maketia utilise ce qui est nécessaire pour te connecter et afficher la bonne page. Avec ton accord, nous mesurons aussi
        l'audience et l'efficacité des publicités (Meta, TikTok, Google). Tes données ne sont jamais vendues.{" "}
        <Link href="/confidentialite#cookies">En savoir plus</Link>
      </p>
      <div className="consent-actions">
        <button type="button" className="secondary" onClick={() => choose("essential")}>Refuser</button>
        <button type="button" onClick={() => choose("all")}>Accepter</button>
      </div>
    </div>
  );
}

/** Lien du pied de page pour changer d'avis. */
export function ConsentLink() {
  return (
    <button type="button" className="link-plain" onClick={openConsent}>Gérer les cookies</button>
  );
}
