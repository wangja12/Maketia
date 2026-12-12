import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Maketia",
  description: "Déposez votre produit digital. L'IA écrit la page de vente, vos clients paient en Mobile Money ou carte, l'accès est livré tout seul.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
