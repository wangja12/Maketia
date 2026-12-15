// Page montrée sans connexion quand la page demandée n'a pas été gardée sur le téléphone.
import { Logo } from "@/components/landing/Art.tsx";

export const metadata = { title: "Hors ligne", robots: { index: false, follow: false } };

export default function Offline() {
  return (
    <main className="container narrow">
      <p><Logo href="/" size={22} /></p>
      <h1>Pas de connexion</h1>
      <p>Cette page n'est pas encore gardée sur ton téléphone. Les achats que tu as déjà ouverts restent disponibles : retourne sur la page de ton achat ou sur Mes achats.</p>
      <p><a className="button" href="/mes-achats">Mes achats</a></p>
    </main>
  );
}
