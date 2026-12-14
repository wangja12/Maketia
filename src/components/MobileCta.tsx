import Link from "next/link";

/** Bouton d'action toujours visible en bas de l'écran sur téléphone. */
export function MobileCta() {
  return (
    <div className="mobile-cta">
      <Link className="button" href="/connexion">Créer mon compte gratuit</Link>
    </div>
  );
}
