import type { Metadata } from "next";
import { Anton, Outfit, Playfair_Display } from "next/font/google";
import "./globals.css";
import "./pages-modeles.css";

const outfit = Outfit({ subsets: ["latin"], display: "swap", variable: "--font-main" });
const serif = Playfair_Display({ subsets: ["latin"], display: "swap", variable: "--font-serif", weight: ["600", "700", "800"] });
const impact = Anton({ subsets: ["latin"], display: "swap", variable: "--font-impact", weight: "400" });

export const metadata: Metadata = {
  title: "Maketia",
  description: "Déposez votre produit digital. L'IA écrit la page de vente, vos clients paient en Mobile Money ou carte, l'accès est livré tout seul.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${outfit.variable} ${serif.variable} ${impact.variable}`}>
      <body>{children}</body>
    </html>
  );
}
