import type { MetadataRoute } from "next";

// Application installable (PWA) : Maketia s'ajoute à l'écran d'accueil du téléphone, sans passer par un store.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Maketia",
    short_name: "Maketia",
    description: "Vends et retrouve tes produits digitaux, même sans connexion.",
    start_url: "/mes-achats?app=1",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    lang: "fr",
    icons: [
      { src: "/pwa/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/pwa/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/pwa/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Mes achats", url: "/mes-achats?app=1" },
      { name: "Espace créateur", url: "/tableau-de-bord" },
    ],
  };
}
