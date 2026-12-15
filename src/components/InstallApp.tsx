"use client";
// Enregistre le service hors ligne et propose d'installer Maketia sur l'écran d'accueil quand le téléphone le permet.
import { useEffect, useState } from "react";

interface InstallPrompt extends Event { prompt: () => Promise<void> }

export function InstallApp({ offer = false }: { offer?: boolean }) {
  const [evt, setEvt] = useState<InstallPrompt | null>(null);
  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvt(e as InstallPrompt);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);
  if (!offer || !evt) return null;
  return (
    <p className="install-app">
      <span>Installe Maketia sur ton téléphone : tes achats déjà ouverts restent lisibles sans connexion.</span>
      <button type="button" className="secondary" onClick={() => evt.prompt().finally(() => setEvt(null))}>Installer</button>
    </p>
  );
}
