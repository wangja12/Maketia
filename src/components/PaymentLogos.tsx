/** Logos des moyens de paiement acceptés (fichiers dans public/logos/paiement). */
export const LOGOS: { name: string; src?: string; w: number; bg?: string }[] = [
  { name: "Wave", src: "/logos/paiement/wave.png", w: 26 },
  { name: "Orange Money", src: "/logos/paiement/orange-money.svg", w: 90 },
  { name: "MTN MoMo", src: "/logos/paiement/mtn.svg", w: 44, bg: "#ffcb05" },
  { name: "Moov Money", src: "/logos/paiement/moov-africa.png", w: 38 },
  { name: "Visa", src: "/logos/paiement/visa.svg", w: 46 },
  { name: "Mastercard", src: "/logos/paiement/mastercard.svg", w: 38 },
];

export function PaymentLogos({ center = false }: { center?: boolean }) {
  return (
    <div className="pay-logos" style={center ? { justifyContent: "center" } : undefined} aria-label="Moyens de paiement acceptés">
      {LOGOS.map((l) => (
        <span key={l.name} className="pay-logo" style={l.bg ? { background: l.bg, borderColor: l.bg } : undefined} title={l.name}>
          {l.src ? <img src={l.src} alt={l.name} width={l.w} height={l.src.endsWith(".png") ? 26 : 22} style={l.src.endsWith(".png") ? { height: 26 } : undefined} /> : <b>{l.name}</b>}
        </span>
      ))}
    </div>
  );
}
