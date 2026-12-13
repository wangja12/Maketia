"use client";
// Planche de comparaison de styles d'icônes (page interne, pas en production).
// Trois vraies bibliothèques à licence libre pour un usage commercial :
// A. Font Awesome 6 Free, style plein (icônes sous licence CC BY 4.0, attribution dans le code source).
// B. Material Design Icons de Google, style plein arrondi (licence Apache 2.0).
// C. Flat Color Icons d'Icons8, style coloré détaillé (licence MIT).
import type { ComponentType } from "react";
import { FaLock, FaEnvelope, FaShieldHalved } from "react-icons/fa6";
import { MdLock, MdEmail, MdVerifiedUser } from "react-icons/md";
import { FcLock, FcDownload, FcApproval } from "react-icons/fc";

type Ico = ComponentType<{ size?: number; color?: string; "aria-hidden"?: boolean }>;
const LABELS = ["Paiement 100 % sécurisé", "Lien envoyé par e-mail", "Remboursé sous 7 jours"];
const STYLES: { id: string; name: string; note: string; icons: Ico[]; colored?: boolean }[] = [
  { id: "A", name: "Style A : plein, classique du web", note: "Font Awesome 6", icons: [FaLock, FaEnvelope, FaShieldHalved] },
  { id: "B", name: "Style B : plein arrondi, type applications", note: "Material Design de Google", icons: [MdLock, MdEmail, MdVerifiedUser] },
  { id: "C", name: "Style C : coloré et détaillé", note: "Flat Color Icons", icons: [FcLock, FcDownload, FcApproval], colored: true },
];

export function Planche({ accent }: { accent: string }) {
  return (
    <div style={{ fontFamily: "var(--font-main), system-ui, sans-serif", background: "#fbf3f1", padding: "28px 16px", minHeight: "100vh" }}>
      {STYLES.map((s) => (
        <section key={s.id} id={`style-${s.id}`} style={{ maxWidth: 900, margin: "0 auto 22px", background: "#fff", border: "1px solid #eee", borderRadius: 6, padding: "22px 18px 26px" }}>
          <h2 style={{ margin: "0 0 2px", fontSize: "1.15rem", fontWeight: 800, color: "#1b1310" }}>{s.name}</h2>
          <p style={{ margin: "0 0 20px", fontSize: ".85rem", color: "#7a6a64" }}>{s.note}</p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 12, textAlign: "center" }}>
            {s.icons.map((I, i) => (
              <div key={i} style={{ display: "grid", justifyItems: "center", gap: 10 }}>
                <I size={44} color={s.colored ? undefined : accent} aria-hidden />
                <span style={{ fontWeight: 700, fontSize: ".9rem", lineHeight: 1.3, color: "#1b1310" }}>{LABELS[i]}</span>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
