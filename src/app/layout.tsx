import type { Metadata, Viewport } from "next";
import { Anton, IBM_Plex_Mono, Newsreader, Outfit, Playfair_Display } from "next/font/google";
import "./globals.css";
import "./pages-modeles.css";
import { siteUrl } from "@/lib/env.ts";
import { ConsentBanner } from "@/components/ConsentBanner.tsx";
import { AdPixels } from "@/components/AdPixels.tsx";
import { platformAdIds } from "@/lib/services/ads.ts";

const outfit = Outfit({ subsets: ["latin"], display: "swap", variable: "--font-main" });
const serif = Playfair_Display({ subsets: ["latin"], display: "swap", variable: "--font-serif", weight: ["600", "700", "800"] });
const impact = Anton({ subsets: ["latin"], display: "swap", variable: "--font-impact", weight: "400" });
// Styles de page « Éditorial », « Lettre » et « Programme » : texte à empattement lisible et étiquettes en chasse fixe.
const reading = Newsreader({ subsets: ["latin"], display: "swap", variable: "--font-reading", style: ["normal", "italic"] });
const mono = IBM_Plex_Mono({ subsets: ["latin"], display: "swap", variable: "--font-mono", weight: ["400", "500"] });

const DESCRIPTION =
  "Vends tes e-books et tes formations : l'IA écrit plusieurs pages de vente, tes clients paient en Mobile Money ou par carte, et l'accès est livré tout seul.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "Maketia · Vends tes produits digitaux en Mobile Money", template: "%s · Maketia" },
  description: DESCRIPTION,
  applicationName: "Maketia",
  openGraph: {
    type: "website",
    locale: "fr_CI",
    siteName: "Maketia",
    title: "Maketia · Vends tes produits digitaux en Mobile Money",
    description: DESCRIPTION,
  },
  twitter: { card: "summary_large_image", title: "Maketia", description: DESCRIPTION },
  // Code fourni par Google Search Console (méthode « balise HTML »), à mettre dans la variable GOOGLE_SITE_VERIFICATION.
  verification: process.env.GOOGLE_SITE_VERIFICATION ? { google: process.env.GOOGLE_SITE_VERIFICATION } : undefined,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0073ba",
};

// Aperçu des palettes : ?palette=prune|encre|indigo (gardée pendant la visite), ?palette=bleu pour revenir. À retirer une fois la palette choisie.
const PALETTE_SCRIPT = `try{var q=new URLSearchParams(location.search).get("palette"),k="mk-palette",ok=/^(prune|encre|indigo)$/;if(q){if(ok.test(q))sessionStorage.setItem(k,q);else sessionStorage.removeItem(k)}var p=sessionStorage.getItem(k);if(p&&ok.test(p))document.documentElement.setAttribute("data-palette",p)}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" suppressHydrationWarning className={`${outfit.variable} ${serif.variable} ${impact.variable} ${reading.variable} ${mono.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: PALETTE_SCRIPT }} />
      </head>
      <body>
        {children}
        <AdPixels ids={platformAdIds()} />
        <ConsentBanner umamiUrl={process.env.UMAMI_SCRIPT_URL ?? null} umamiId={process.env.UMAMI_WEBSITE_ID ?? null} />
      </body>
    </html>
  );
}
