// Illustrations de Maketia, dessinées en SVG pour ce site.
import Link from "next/link";

/** Le M en ruban du logo Maketia, seul (icône). */
export function LogoMark({ size = 34 }: { size?: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="logo-mark-img" src="/brand/maketia-m.png" alt="" aria-hidden="true" width={size} height={size} />;
}

/** Logo complet (M en ruban + « aketia »). size = hauteur en pixels. */
export function Logo({ href = "/", size = 34 }: { href?: string; size?: number }) {
  const width = Math.round((size * 1200) / 202);
  return (
    <Link href={href} className="logo" aria-label="Maketia, accueil">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/maketia-logo@2x.png" srcSet="/brand/maketia-logo.png 1x, /brand/maketia-logo@2x.png 2x" alt="Maketia" width={width} height={size} className="logo-img" />
    </Link>
  );
}

const T = "#181c39", M = "#8a8fa3", L = "#e8eaf0", B = "#00a0ff", S = "#f4f5f7";

function Frame({ title, children, actions }: { title: string; children?: React.ReactNode; actions?: string[] }) {
  return (
    <svg className="art" viewBox="0 0 800 430" role="img" aria-label={`Illustration : ${title}`}>
      <rect width="800" height="430" fill="#fff" />
      <text x="30" y="44" fontSize="17" fontWeight="600" fill={T}>{title}</text>
      {(actions ?? []).map((a, i) => (
        <g key={a}>
          <rect x={800 - 30 - (i + 1) * 120 + 10} y="24" width="110" height="30" rx="5" fill={i === 0 ? B : "#7cc8ff"} />
          <text x={800 - 30 - (i + 1) * 120 + 65} y="44" fontSize="12" textAnchor="middle" fill="#fff" fontWeight="600">{a}</text>
        </g>
      ))}
      {children}
    </svg>
  );
}

export function SlideSalesPage() {
  return (
    <Frame title="Éditeur de page de vente" actions={["Publier", "Aperçu"]}>
      <rect x="30" y="74" width="180" height="330" rx="8" fill={S} />
      {["Titre", "Sous-titre", "Bénéfices", "Contenu", "Questions", "Bouton"].map((s, i) => (
        <g key={s}>
          <rect x="42" y={88 + i * 50} width="156" height="38" rx="6" fill={i === 0 ? "#e5f5ff" : "#fff"} stroke={i === 0 ? B : L} />
          <text x="56" y={112 + i * 50} fontSize="13" fill={i === 0 ? B : T}>{s}</text>
        </g>
      ))}
      <rect x="230" y="74" width="540" height="330" rx="8" fill="#fff" stroke={L} />
      <rect x="290" y="104" width="420" height="34" rx="4" fill="none" stroke={B} strokeWidth="2" />
      <text x="500" y="128" fontSize="20" fontWeight="700" fill={T} textAnchor="middle">Le guide Excel du débutant</text>
      <rect x="350" y="152" width="300" height="10" rx="5" fill={L} />
      <rect x="380" y="170" width="240" height="10" rx="5" fill={L} />
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <circle cx="330" cy={210 + i * 28} r="6" fill={B} />
          <rect x="346" y={205 + i * 28} width={260 - i * 40} height="10" rx="5" fill={L} />
        </g>
      ))}
      <rect x="400" y="300" width="200" height="44" rx="6" fill={B} />
      <text x="500" y="328" fontSize="15" fontWeight="600" fill="#fff" textAnchor="middle">Acheter · 9 900 FCFA</text>
      <rect x="590" y="360" width="160" height="30" rx="15" fill="#181c39" />
      <text x="670" y="380" fontSize="12" fill="#fff" textAnchor="middle">Texte proposé par l'IA</text>
    </Frame>
  );
}

export function SlidePayment() {
  const rows: { n: string; src?: string; w: number; bg?: string }[] = [
    { n: "Wave", src: "/logos/paiement/wave.png", w: 30 },
    { n: "Orange Money", src: "/logos/paiement/orange-money.svg", w: 90 },
    { n: "MTN MoMo", src: "/logos/paiement/mtn.svg", w: 44, bg: "#ffcb05" },
    { n: "Moov Money", src: "/logos/paiement/moov-africa.png", w: 50 },
    { n: "Carte bancaire", src: "/logos/paiement/visa.svg", w: 46 },
  ];
  return (
    <Frame title="Paiement de ton client">
      <rect x="60" y="74" width="300" height="330" rx="10" fill={S} />
      <text x="84" y="110" fontSize="14" fill={M}>Le guide Excel du débutant</text>
      <text x="84" y="142" fontSize="28" fontWeight="700" fill={T}>9 900 FCFA</text>
      <rect x="84" y="164" width="252" height="1" fill={L} />
      <text x="84" y="196" fontSize="13" fill={M}>E-mail</text>
      <rect x="84" y="206" width="252" height="40" rx="6" fill="#fff" stroke={L} />
      <text x="96" y="231" fontSize="13" fill={T}>client@exemple.com</text>
      <rect x="84" y="270" width="252" height="44" rx="6" fill={B} />
      <text x="210" y="297" fontSize="15" fontWeight="600" fill="#fff" textAnchor="middle">Payer 9 900 FCFA</text>
      <text x="210" y="344" fontSize="12" fill={M} textAnchor="middle">Paiement sécurisé</text>
      {rows.map((r, i) => (
        <g key={r.n}>
          <rect x="400" y={84 + i * 62} width="340" height="50" rx="8" fill="#fff" stroke={i === 0 ? B : L} strokeWidth={i === 0 ? 2 : 1} />
          {r.src && r.bg && <rect x="414" y={93 + i * 62} width={r.w + 16} height="32" rx="5" fill={r.bg} />}
          {r.src && <image href={r.src} x={r.bg ? 422 : 418} y={r.src.endsWith(".png") ? 94 + i * 62 : 98 + i * 62} width={r.w} height={r.src.endsWith(".png") ? 30 : 22} preserveAspectRatio="xMinYMid meet" />}
          {r.n === "Carte bancaire" && <image href="/logos/paiement/mastercard.svg" x="470" y={98 + i * 62} width="36" height="22" preserveAspectRatio="xMinYMid meet" />}
          <text x={r.n === "Carte bancaire" ? 520 : r.bg ? 476 : 418 + r.w + 12} y={114 + i * 62} fontSize="15" fill={T}>{r.n === "Orange Money" ? "" : r.n}</text>
          {i === 0 && <circle cx="712" cy={109 + i * 62} r="8" fill={B} />}
        </g>
      ))}
    </Frame>
  );
}

export function SlideDashboard() {
  const pts = [40, 70, 55, 95, 80, 130, 120, 165, 150, 190];
  return (
    <Frame title="Tableau de bord" actions={["Nouveau produit"]}>
      {[["Ventes du mois", "38"], ["Chiffre d'affaires", "412 500 FCFA"], ["Visiteurs", "2 140"], ["Conversion", "1,8 %"]].map(([k, v], i) => (
        <g key={k}>
          <rect x={30 + i * 187} y="74" width="175" height="80" rx="8" fill={S} />
          <text x={46 + i * 187} y="102" fontSize="12" fill={M}>{k}</text>
          <text x={46 + i * 187} y="134" fontSize={i === 1 ? 17 : 22} fontWeight="700" fill={T}>{v}</text>
        </g>
      ))}
      <rect x="30" y="172" width="740" height="232" rx="8" fill="#fff" stroke={L} />
      <text x="50" y="200" fontSize="13" fontWeight="600" fill={T}>Ventes des 10 derniers jours</text>
      <polyline fill="none" stroke={B} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"
        points={pts.map((p, i) => `${70 + i * 72},${380 - p}`).join(" ")} />
      <polygon fill={B} opacity=".08" points={`70,380 ${pts.map((p, i) => `${70 + i * 72},${380 - p}`).join(" ")} ${70 + 9 * 72},380`} />
      <text x="50" y="250" fontSize="11" fill={M}>Exemple de données</text>
    </Frame>
  );
}

export function SlideCourse() {
  return (
    <Frame title="Espace formation">
      <rect x="30" y="74" width="500" height="282" rx="8" fill="#181c39" />
      <circle cx="280" cy="215" r="34" fill="#fff" opacity=".95" />
      <path d="M270 198l28 17-28 17z" fill={B} />
      <text x="510" y="340" fontSize="11" fill="#fff" opacity=".5" textAnchor="end">eleve@exemple.com</text>
      <rect x="30" y="372" width="500" height="8" rx="4" fill={L} />
      <rect x="30" y="372" width="310" height="8" rx="4" fill={B} />
      <text x="550" y="96" fontSize="13" fontWeight="600" fill={T}>Module 1 · Les bases</text>
      {["Bienvenue", "Les cellules", "Les formules", "Les tableaux", "Exercice final"].map((l, i) => (
        <g key={l}>
          <rect x="550" y={110 + i * 50} width="220" height="40" rx="6" fill={i === 2 ? "#e5f5ff" : S} />
          <circle cx="570" cy={130 + i * 50} r="7" fill={i < 2 ? "#12a150" : i === 2 ? B : "#c9ccd6"} />
          <text x="586" y={135 + i * 50} fontSize="13" fill={T}>{l}</text>
        </g>
      ))}
    </Frame>
  );
}

export function SlideFollowUp() {
  return (
    <Frame title="Relances et alertes">
      <rect x="30" y="74" width="360" height="330" rx="8" fill={S} />
      <text x="50" y="104" fontSize="13" fontWeight="600" fill={T}>Paiement non terminé</text>
      {[["Après 1 heure", "E-mail de relance"], ["Après 24 heures", "Second rappel"], ["Paiement reçu", "Accès envoyé tout seul"]].map(([a, b], i) => (
        <g key={a}>
          <rect x="50" y={124 + i * 86} width="320" height="62" rx="8" fill="#fff" stroke={i === 2 ? "#12a150" : L} />
          <circle cx="78" cy={155 + i * 86} r="12" fill={i === 2 ? "#12a150" : B} />
          <text x="100" y={150 + i * 86} fontSize="12" fill={M}>{a}</text>
          <text x="100" y={169 + i * 86} fontSize="14" fill={T}>{b}</text>
          {i < 2 && <rect x="77" y={186 + i * 86} width="2" height="24" fill={L} />}
        </g>
      ))}
      <rect x="420" y="74" width="350" height="150" rx="8" fill="#fff" stroke={L} />
      <circle cx="450" cy="110" r="14" fill="#29a9eb" />
      <text x="474" y="106" fontSize="13" fontWeight="600" fill={T}>Alerte Telegram</text>
      <text x="474" y="124" fontSize="12" fill={M}>Nouvelle vente</text>
      <text x="440" y="168" fontSize="15" fill={T}>Le guide Excel du débutant</text>
      <text x="440" y="196" fontSize="18" fontWeight="700" fill={B}>+9 900 FCFA</text>
      <rect x="420" y="244" width="350" height="160" rx="8" fill="#fff" stroke={L} />
      <text x="440" y="276" fontSize="13" fontWeight="600" fill={T}>Résumé du soir</text>
      {[0, 1, 2].map((i) => <rect key={i} x="440" y={296 + i * 26} width={280 - i * 50} height="10" rx="5" fill={L} />)}
    </Frame>
  );
}

const ICONS: Record<string, React.ReactNode> = {
  thumb: <path d="M7 10v11H4V10zM7 10l4-7c1.5 0 2.5 1 2.2 2.6L12.6 9H19a2 2 0 012 2.3l-1.2 7A2 2 0 0117.8 20H7" />,
  check: <><circle cx="12" cy="12" r="9" /><path d="M8 12.5l2.7 2.5L16 9.5" /></>,
  book: <><path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2z" /><path d="M4 21V5" /></>,
  play: <><rect x="3" y="5" width="18" height="14" rx="3" /><path d="M10 9l5 3-5 3z" /></>,
  layers: <><path d="M12 3l9 5-9 5-9-5z" /><path d="M3 13l9 5 9-5" /></>,
};
export function Icon({ name, size = 18 }: { name: string; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[name]}
    </svg>
  );
}
