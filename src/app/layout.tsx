import type { Metadata } from "next";
import { Outfit } from "next/font/google";
import "./globals.css";

const outfit = Outfit({ subsets: ["latin"], display: "swap", variable: "--font-main" });

export const metadata: Metadata = {
  title: "Maketia",
  description: "Déposez votre produit digital. L'IA écrit la page de vente, vos clients paient en Mobile Money ou carte, l'accès est livré tout seul.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={outfit.variable}>
      <body>{children}</body>
    </html>
  );
}
