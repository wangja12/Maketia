// Illustrations de Maketia, dessinées en SVG pour ce site.

export function LogoMark({ size = 34 }: { size?: number }) {
  return <span className="logo-mark" style={{ width: size, height: size }}>M</span>;
}

export function PhoneArt() {
  return (
    <svg viewBox="0 0 620 520" aria-hidden="true" className="float">
      <defs>
        <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity=".95" />
          <stop offset="1" stopColor="#dbe8ff" stopOpacity=".85" />
        </linearGradient>
        <linearGradient id="scr" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f7f9ff" />
          <stop offset="1" stopColor="#e9f0ff" />
        </linearGradient>
      </defs>
      <ellipse cx="320" cy="490" rx="220" ry="18" fill="#1c2f8a" opacity=".25" />
      <rect x="215" y="40" width="210" height="430" rx="34" fill="#1b2347" />
      <rect x="227" y="54" width="186" height="402" rx="26" fill="url(#scr)" />
      <rect x="290" y="64" width="60" height="10" rx="5" fill="#1b2347" />
      <rect x="245" y="100" width="150" height="16" rx="8" fill="#c9d7f5" />
      <circle cx="320" cy="190" r="44" fill="#12a150" />
      <path d="M300 190l14 14 26-28" stroke="#fff" strokeWidth="9" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <text x="320" y="268" textAnchor="middle" fontSize="17" fontWeight="700" fill="#16181d">Paiement reçu</text>
      <text x="320" y="300" textAnchor="middle" fontSize="24" fontWeight="800" fill="#0a7cff">+15 000 FCFA</text>
      <rect x="250" y="330" width="140" height="12" rx="6" fill="#d6e1f7" />
      <rect x="265" y="352" width="110" height="12" rx="6" fill="#d6e1f7" />
      <rect x="250" y="396" width="140" height="38" rx="19" fill="#0a7cff" />
      <text x="320" y="420" textAnchor="middle" fontSize="14" fontWeight="700" fill="#fff">Accès envoyé</text>
      <g>
        <rect x="40" y="110" width="170" height="64" rx="18" fill="url(#glass)" />
        <circle cx="76" cy="142" r="18" fill="#1dc3f0" />
        <text x="105" y="148" fontSize="17" fontWeight="700" fill="#16181d">Wave</text>
      </g>
      <g>
        <rect x="20" y="220" width="190" height="64" rx="18" fill="url(#glass)" />
        <circle cx="56" cy="252" r="18" fill="#ff7a00" />
        <text x="85" y="258" fontSize="17" fontWeight="700" fill="#16181d">Orange Money</text>
      </g>
      <g>
        <rect x="440" y="150" width="160" height="64" rx="18" fill="url(#glass)" />
        <circle cx="476" cy="182" r="18" fill="#ffcc00" />
        <text x="505" y="188" fontSize="17" fontWeight="700" fill="#16181d">MTN</text>
      </g>
      <g>
        <rect x="430" y="270" width="175" height="96" rx="18" fill="url(#glass)" />
        <text x="450" y="300" fontSize="13" fill="#6b7280">Ventes du jour</text>
        <text x="450" y="328" fontSize="22" fontWeight="800" fill="#16181d">12</text>
        <rect x="520" y="318" width="12" height="30" rx="4" fill="#a9c8ff" />
        <rect x="538" y="306" width="12" height="42" rx="4" fill="#7aa9ff" />
        <rect x="556" y="294" width="12" height="54" rx="4" fill="#0a7cff" />
      </g>
    </svg>
  );
}

export function PageArt() {
  return (
    <svg viewBox="0 0 620 520" aria-hidden="true" className="float">
      <defs>
        <linearGradient id="gp" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#0a7cff" />
          <stop offset="1" stopColor="#a855f7" />
        </linearGradient>
      </defs>
      <ellipse cx="320" cy="490" rx="240" ry="16" fill="#6d5cf6" opacity=".15" />
      <rect x="70" y="50" width="470" height="410" rx="24" fill="#fff" />
      <rect x="70" y="50" width="470" height="44" rx="24" fill="#f1f4fb" />
      <rect x="70" y="80" width="470" height="14" fill="#f1f4fb" />
      <circle cx="100" cy="72" r="7" fill="#ff8a8a" />
      <circle cx="122" cy="72" r="7" fill="#ffd46b" />
      <circle cx="144" cy="72" r="7" fill="#7fe0a0" />
      <rect x="110" y="126" width="260" height="22" rx="11" fill="#16181d" />
      <rect x="110" y="160" width="200" height="22" rx="11" fill="url(#gp)" />
      <rect x="110" y="204" width="300" height="12" rx="6" fill="#dfe5f0" />
      <rect x="110" y="226" width="260" height="12" rx="6" fill="#dfe5f0" />
      <circle cx="120" cy="268" r="7" fill="#0a7cff" />
      <rect x="136" y="262" width="210" height="12" rx="6" fill="#dfe5f0" />
      <circle cx="120" cy="296" r="7" fill="#0a7cff" />
      <rect x="136" y="290" width="180" height="12" rx="6" fill="#dfe5f0" />
      <circle cx="120" cy="324" r="7" fill="#0a7cff" />
      <rect x="136" y="318" width="230" height="12" rx="6" fill="#dfe5f0" />
      <rect x="110" y="370" width="190" height="46" rx="23" fill="#0a7cff" />
      <text x="205" y="399" textAnchor="middle" fontSize="16" fontWeight="700" fill="#fff">Acheter · 9 900 FCFA</text>
      <rect x="400" y="150" width="110" height="150" rx="16" fill="#eef3ff" />
      <rect x="420" y="172" width="70" height="90" rx="8" fill="url(#gp)" opacity=".85" />
      <rect x="420" y="272" width="70" height="10" rx="5" fill="#c9d4ee" />
      <g>
        <rect x="370" y="20" width="200" height="56" rx="28" fill="#16181d" />
        <circle cx="400" cy="48" r="14" fill="url(#gp)" />
        <path d="M393 48l5 5 9-10" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" />
        <text x="424" y="54" fontSize="16" fontWeight="700" fill="#fff">Écrite par l'IA</text>
      </g>
      <g>
        <rect x="20" y="400" width="200" height="70" rx="18" fill="#fff" stroke="#e5e8ef" />
        <text x="40" y="428" fontSize="13" fill="#6b7280">Version B</text>
        <text x="40" y="455" fontSize="18" fontWeight="800" fill="#12a150">vend le mieux</text>
      </g>
    </svg>
  );
}

/* Petits écrans de la bande de présentation */
export function ShotSales() {
  return (
    <svg viewBox="0 0 320 190" aria-hidden="true">
      <rect width="320" height="190" fill="#eef4ff" />
      <rect x="20" y="16" width="280" height="160" rx="12" fill="#fff" />
      <rect x="36" y="34" width="150" height="12" rx="6" fill="#16181d" />
      <rect x="36" y="54" width="110" height="12" rx="6" fill="#6d5cf6" />
      <rect x="36" y="80" width="170" height="8" rx="4" fill="#dfe5f0" />
      <rect x="36" y="96" width="140" height="8" rx="4" fill="#dfe5f0" />
      <rect x="36" y="130" width="110" height="28" rx="14" fill="#0a7cff" />
      <rect x="220" y="40" width="64" height="90" rx="10" fill="#dbe7ff" />
    </svg>
  );
}
export function ShotDashboard() {
  return (
    <svg viewBox="0 0 320 190" aria-hidden="true">
      <rect width="320" height="190" fill="#f1fbf5" />
      <rect x="20" y="16" width="86" height="50" rx="10" fill="#fff" />
      <rect x="117" y="16" width="86" height="50" rx="10" fill="#fff" />
      <rect x="214" y="16" width="86" height="50" rx="10" fill="#fff" />
      <rect x="30" y="28" width="40" height="7" rx="3" fill="#c5ccd8" />
      <rect x="30" y="42" width="56" height="12" rx="5" fill="#16181d" />
      <rect x="127" y="28" width="40" height="7" rx="3" fill="#c5ccd8" />
      <rect x="127" y="42" width="48" height="12" rx="5" fill="#12a150" />
      <rect x="224" y="28" width="40" height="7" rx="3" fill="#c5ccd8" />
      <rect x="224" y="42" width="60" height="12" rx="5" fill="#0a7cff" />
      <rect x="20" y="76" width="280" height="100" rx="10" fill="#fff" />
      <polyline points="36,160 76,140 116,148 156,118 196,124 236,96 280,90" fill="none" stroke="#12a150" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
export function ShotPayment() {
  return (
    <svg viewBox="0 0 320 190" aria-hidden="true">
      <rect width="320" height="190" fill="#fff6ea" />
      <rect x="110" y="12" width="100" height="170" rx="16" fill="#1b2347" />
      <rect x="117" y="20" width="86" height="154" rx="11" fill="#fff" />
      <rect x="127" y="34" width="66" height="8" rx="4" fill="#dfe5f0" />
      <rect x="127" y="56" width="66" height="24" rx="8" fill="#e8f7ff" />
      <rect x="127" y="86" width="66" height="24" rx="8" fill="#fff0e0" />
      <rect x="127" y="116" width="66" height="24" rx="8" fill="#fff9d6" />
      <circle cx="140" cy="68" r="7" fill="#1dc3f0" />
      <circle cx="140" cy="98" r="7" fill="#ff7a00" />
      <circle cx="140" cy="128" r="7" fill="#ffcc00" />
      <rect x="127" y="148" width="66" height="18" rx="9" fill="#0a7cff" />
    </svg>
  );
}
export function ShotCourse() {
  return (
    <svg viewBox="0 0 320 190" aria-hidden="true">
      <rect width="320" height="190" fill="#f4f0ff" />
      <rect x="20" y="16" width="180" height="110" rx="12" fill="#1b2347" />
      <circle cx="110" cy="71" r="20" fill="#fff" opacity=".9" />
      <path d="M104 61l16 10-16 10z" fill="#6d5cf6" />
      <rect x="20" y="138" width="180" height="8" rx="4" fill="#dcd4fb" />
      <rect x="20" y="138" width="110" height="8" rx="4" fill="#6d5cf6" />
      <rect x="212" y="16" width="88" height="30" rx="8" fill="#fff" />
      <rect x="212" y="54" width="88" height="30" rx="8" fill="#fff" />
      <rect x="212" y="92" width="88" height="30" rx="8" fill="#fff" />
      <circle cx="226" cy="31" r="6" fill="#12a150" />
      <circle cx="226" cy="69" r="6" fill="#12a150" />
      <circle cx="226" cy="107" r="6" fill="#dcd4fb" />
    </svg>
  );
}
export function ShotFollowUp() {
  return (
    <svg viewBox="0 0 320 190" aria-hidden="true">
      <rect width="320" height="190" fill="#fdf0f6" />
      <rect x="24" y="24" width="180" height="40" rx="14" fill="#fff" />
      <rect x="38" y="38" width="130" height="10" rx="5" fill="#dfe5f0" />
      <rect x="116" y="76" width="180" height="40" rx="14" fill="#0a7cff" />
      <rect x="130" y="90" width="130" height="10" rx="5" fill="#cfe3ff" />
      <rect x="24" y="128" width="150" height="40" rx="14" fill="#fff" />
      <rect x="38" y="142" width="100" height="10" rx="5" fill="#dfe5f0" />
      <circle cx="270" cy="150" r="20" fill="#12a150" />
      <path d="M261 150l6 6 12-13" stroke="#fff" strokeWidth="4" fill="none" strokeLinecap="round" />
    </svg>
  );
}

/* Icônes des cartes */
const ICONS: Record<string, React.ReactNode> = {
  ia: <path d="M12 3l2.2 5.3L20 10l-5.8 1.7L12 17l-2.2-5.3L4 10l5.8-1.7z" />,
  pay: <><rect x="6" y="2.5" width="12" height="19" rx="3" /><path d="M10 18h4" /></>,
  send: <path d="M3 11l18-8-8 18-2-8z" />,
  video: <><rect x="2.5" y="5" width="14" height="14" rx="3" /><path d="M16.5 10l5-3v10l-5-3" /></>,
  ab: <><path d="M4 20V9l4-5 4 5v11" /><path d="M14 20v-8h6v8" /></>,
  bell: <><path d="M6 16V11a6 6 0 0112 0v5l2 2H4z" /><path d="M10 21h4" /></>,
};
export function Icon({ name, color }: { name: string; color: string }) {
  return (
    <svg viewBox="0 0 24 24" width="56" height="56" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[name]}
    </svg>
  );
}
