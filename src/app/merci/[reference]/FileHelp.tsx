// Aide affichée sous un fichier acheté : comment ouvrir une archive ou installer une application.
import { fileKind, isApp, isArchive } from "@/lib/core/file-kinds.ts";

const ZIP_VIDEOS = [
  { slug: "zip-android", label: "Sur Android", steps: ["Ouvre l'appli Fichiers (Files de Google).", "Va dans Téléchargements et touche le fichier .zip.", "Touche « Extraire », puis « Terminé » : ton dossier est prêt."] },
  { slug: "zip-iphone", label: "Sur iPhone", steps: ["Ouvre l'appli Fichiers, puis Téléchargements.", "Touche le fichier .zip.", "Un dossier du même nom apparaît à côté : ouvre-le."] },
  { slug: "zip-windows", label: "Sur Windows", steps: ["Ouvre le dossier Téléchargements.", "Clic droit sur le fichier .zip, puis « Extraire tout… ».", "Clique sur « Extraire » : le dossier s'ouvre."] },
  { slug: "zip-mac", label: "Sur Mac", steps: ["Ouvre le dossier Téléchargements dans le Finder.", "Double-clique sur le fichier .zip.", "Un dossier du même nom apparaît à côté : ouvre-le."] },
];

const RAR_STEPS: [string, string][] = [
  ["Sur Windows 11", "Clic droit sur le fichier .rar, puis « Extraire tout… ». Sur Windows 10, installe d'abord 7-Zip (gratuit)."],
  ["Sur Mac", "Installe The Unarchiver (gratuit, sur l'App Store), puis double-clique sur le fichier .rar."],
  ["Sur Android", "Installe ZArchiver (gratuit, sur Google Play), ouvre le fichier .rar avec, puis touche « Extraire »."],
  ["Sur iPhone", "Le plus simple est d'ouvrir le fichier sur un ordinateur, ou de demander au vendeur une version .zip."],
];

const APP_STEPS: Record<"android" | "windows" | "mac", { title: string; steps: string[] }> = {
  android: {
    title: "Installer l'application sur Android",
    steps: [
      "Touche le fichier .apk téléchargé (dans la notification ou l'appli Fichiers).",
      "Android te demande d'autoriser l'installation d'applis inconnues pour cette appli : touche « Paramètres », active l'option, puis reviens.",
      "Touche « Installer ». Une fois installée, tu peux désactiver à nouveau l'option.",
    ],
  },
  windows: {
    title: "Installer le logiciel sur Windows",
    steps: [
      "Double-clique sur le fichier .exe ou .msi téléchargé.",
      "Si Windows affiche « Windows a protégé votre ordinateur », clique sur « Informations complémentaires », puis « Exécuter quand même ».",
      "Suis les étapes de l'installation.",
    ],
  },
  mac: {
    title: "Installer l'application sur Mac",
    steps: [
      "Double-clique sur le fichier .dmg, puis glisse l'application dans le dossier Applications (pour un .pkg, double-clique et suis les étapes).",
      "Si le Mac indique qu'il ne peut pas vérifier le développeur : ouvre Réglages Système › Confidentialité et sécurité, puis clique sur « Ouvrir quand même ».",
      "Ouvre l'application depuis le dossier Applications.",
    ],
  },
};

export function FileHelp({ filename, sha256 }: { filename: string; sha256?: string | null }) {
  const kind = fileKind(filename);
  if (kind === "zip") {
    return (
      <details className="file-help">
        <summary>Comment ouvrir ce fichier ZIP</summary>
        {ZIP_VIDEOS.map((v) => (
          <details key={v.slug} className="file-help-os">
            <summary>{v.label}</summary>
            <video src={`/tutos/${v.slug}.mp4`} poster={`/tutos/${v.slug}.jpg`} controls playsInline preload="none" muted />
            <ol>{v.steps.map((s) => <li key={s}>{s}</li>)}</ol>
          </details>
        ))}
      </details>
    );
  }
  if (isArchive(kind)) {
    return (
      <details className="file-help">
        <summary>Comment ouvrir ce fichier {kind === "rar" ? "RAR" : "7z"}</summary>
        <ul>{RAR_STEPS.map(([os, s]) => <li key={os}><b>{os} :</b> {kind === "rar" ? s : s.replace(/\.rar/g, ".7z")}</li>)}</ul>
      </details>
    );
  }
  if (isApp(kind)) {
    const app = APP_STEPS[kind as "android" | "windows" | "mac"];
    return (
      <details className="file-help">
        <summary>{app.title}</summary>
        <p className="file-help-warn">Installe seulement une application dont tu connais le vendeur. Ce logiciel vient du créateur, pas d'un magasin officiel : ton appareil va donc te demander une confirmation.</p>
        <ol>{app.steps.map((s) => <li key={s}>{s}</li>)}</ol>
        {sha256 && <p className="file-help-hash">Empreinte SHA-256 : <code>{sha256}</code></p>}
      </details>
    );
  }
  return null;
}
