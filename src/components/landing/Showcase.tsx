"use client";
import { useEffect, useState } from "react";
import { SlideCourse, SlideDashboard, SlideFollowUp, SlidePayment, SlideSalesPage } from "./Art.tsx";

const SLIDES = [
  { label: "Page de vente", el: <SlideSalesPage /> },
  { label: "Paiement", el: <SlidePayment /> },
  { label: "Tableau de bord", el: <SlideDashboard /> },
  { label: "Formations", el: <SlideCourse /> },
  { label: "Relances", el: <SlideFollowUp /> },
];

export function Showcase() {
  const [i, setI] = useState(0);
  const [w, setW] = useState(800);
  useEffect(() => {
    const t = setInterval(() => setI((v) => (v + 1) % SLIDES.length), 4500);
    const fit = () => setW(window.innerWidth < 640 ? window.innerWidth - 32 : window.innerWidth < 1000 ? 440 : 800);
    fit();
    window.addEventListener("resize", fit);
    return () => { clearInterval(t); window.removeEventListener("resize", fit); };
  }, []);
  const gap = 16;
  return (
    <div className="showcase-band" id="fonctionnalites">
      <div className="showcase">
        <div className="track" style={{ transform: `translateX(${-(i * (w + gap)) - w / 2}px)` }}>
          {SLIDES.map((s, n) => (
            <div key={s.label} className={`slide${n === i ? " on" : ""}`} aria-hidden={n !== i}>{s.el}</div>
          ))}
        </div>
      </div>
      <div className="showcase-labels">
        {SLIDES.map((s, n) => (
          <button key={s.label} type="button" className={n === i ? "on" : ""} onClick={() => setI(n)}>{s.label}</button>
        ))}
      </div>
    </div>
  );
}
