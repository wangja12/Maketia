"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { LogoMark, PageArt, PhoneArt } from "./Art.tsx";

function Capture({ label }: { label: string }) {
  return (
    <form className="capture" action="/connexion" method="get">
      <input type="email" name="email" required placeholder="Ton adresse e-mail" aria-label="Ton adresse e-mail" />
      <button type="submit">{label}</button>
    </form>
  );
}

export function HeroCarousel() {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused) return;
    const t = setInterval(() => setI((v) => (v + 1) % 2), 7000);
    return () => clearInterval(t);
  }, [paused]);
  const dark = i === 1;

  return (
    <header className="carousel" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)}>
      <nav className={`lp-nav${dark ? " dark" : ""}`} style={{ color: dark ? undefined : "#fff" }}>
        <Link className="brand" href="/"><LogoMark /> Maketia</Link>
        <a className="active hide-sm" href="#">Accueil</a>
        <a className="hide-sm" href="#fonctionnalites">Fonctionnalités</a>
        <a className="hide-sm" href="#comment">Comment ça marche</a>
        <span className="sep hide-sm" />
        <a className="hide-sm" href="#tarifs">Tarifs</a>
        <a className="hide-sm" href="#faq">Questions</a>
        <span className="right">
          <Link href="/connexion">Connexion</Link>
          <Link className="button pill-cta" href="/connexion">Commencer</Link>
        </span>
      </nav>

      <div className={`slide blue${i === 0 ? " on" : ""}`} aria-hidden={i !== 0}>
        <div>
          <h1>Vends tes produits digitaux, payé en Mobile Money</h1>
          <p className="tag mint">Wave, Orange Money, MTN et carte</p>
          <p className="lead" style={{ color: "#fff" }}>Dépose ton e-book ou ta formation. Tes clients paient en FCFA et reçoivent leur accès tout seuls.</p>
          <Capture label="Commencer gratuitement" />
          <div className="chips">
            <span className="chip">0 FCFA par mois</span>
            <span className="chip">Pas de carte bancaire</span>
          </div>
        </div>
        <div className="art"><PhoneArt /></div>
      </div>

      <div className={`slide pale${i === 1 ? " on" : ""}`} aria-hidden={i !== 1}>
        <div>
          <h1>Ta page de vente<br /><span className="grad-text">écrite par l'IA pour toi</span></h1>
          <ul className="dots-list">
            <li>Pensée pour le téléphone</li>
            <li>Trois versions testées</li>
            <li>Rien d'inventé</li>
          </ul>
          <Link className="button btn-blue" href="/connexion">Essayer maintenant</Link>
        </div>
        <div className="art"><PageArt /></div>
      </div>

      <div className={`indicators${dark ? " dark" : ""}`}>
        {[0, 1].map((n) => (
          <button key={n} type="button" className={n === i ? "on" : ""} aria-label={`Diapositive ${n + 1}`} onClick={() => setI(n)} />
        ))}
      </div>
    </header>
  );
}
