"use client";
// Page d'attente d'un produit fait sur commande : l'état se met à jour seul, et les fichiers apparaissent dès qu'ils sont prêts.
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FaDownload, FaHourglassHalf } from "react-icons/fa6";

export interface CreationFile {
  id: string;
  filename: string;
  mime: string;
  size: number;
  url: string;
}

const STEPS: Record<string, string> = {
  plan: "Lecture de ton plan",
  images: "Création des images réalistes",
  clips: "Tournage des plans de la visite",
  assemble: "Montage de la visite",
  done: "Finitions",
};

function size(n: number): string {
  return n > 1_000_000 ? `${(n / 1_000_000).toFixed(1)} Mo` : `${Math.max(1, Math.round(n / 1000))} Ko`;
}

export function CreationStatus(props: {
  reference: string;
  email: string;
  kind: "visit_video" | "images";
  status: "queued" | "running" | "done" | "failed" | "delivered";
  step: string;
  files: CreationFile[];
  manualLink: string | null;
}) {
  const router = useRouter();
  const [live, setLive] = useState({ status: props.status, step: props.step });
  const waiting = live.status === "queued" || live.status === "running";

  useEffect(() => {
    if (!waiting) return;
    let stop = false;
    const tick = async () => {
      const res = await fetch(`/api/creation/etat?ref=${props.reference}`, { cache: "no-store" }).catch(() => null);
      const data = (await res?.json().catch(() => null)) as { status?: string; step?: string } | null;
      if (stop || !data?.status) return;
      setLive({ status: data.status as typeof props.status, step: data.step ?? live.step });
      if (data.status === "done" || data.status === "failed" || data.status === "delivered") router.refresh();
    };
    void tick();
    const t = setInterval(tick, 8000);
    return () => {
      stop = true;
      clearInterval(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting, props.reference]);

  if (waiting) {
    const order = props.kind === "visit_video" ? ["plan", "images", "clips", "assemble"] : ["plan", "images"];
    const at = Math.max(0, order.indexOf(live.step));
    return (
      <div className="card merci-access" aria-live="polite">
        <h2><FaHourglassHalf aria-hidden /> Ta commande est en préparation</h2>
        <p>
          {props.kind === "visit_video"
            ? "Une visite vidéo prend en général 5 à 10 minutes."
            : "Les images prennent en général 1 à 3 minutes."}{" "}
          Tu peux fermer cette page : un e-mail part à {props.email} dès que c'est prêt, et tu la retrouves dans ton espace acheteur.
        </p>
        <ol className="mto-steps">
          {order.map((s, i) => (
            <li key={s} className={i < at ? "done" : i === at ? "now" : ""}>{STEPS[s]}</li>
          ))}
        </ol>
      </div>
    );
  }

  if (live.status === "failed" && !props.manualLink) {
    return (
      <div className="card merci-access">
        <h2>Ta commande prend un peu plus de temps</h2>
        <p>La création automatique n'a pas abouti. Le créateur est prévenu et va te la livrer lui-même à {props.email}.</p>
      </div>
    );
  }

  const film = props.files.find((f) => f.filename === "visite-complete.mp4");
  return (
    <div className="card merci-access">
      <h2>Ta commande est prête</h2>
      {props.manualLink && (
        <p>
          <a className="button merci-btn" href={props.manualLink} rel="noopener noreferrer nofollow" target="_blank">
            <FaDownload aria-hidden /> Ouvrir ma commande
          </a>
        </p>
      )}
      {film && (
        <a className="button merci-btn" href={film.url}>
          <FaDownload aria-hidden /> Télécharger la visite complète
        </a>
      )}
      {props.files.length > 0 && (
        <ul className="merci-files">
          {props.files.filter((f) => f !== film).map((f) => (
            <li key={f.id}>
              <span className="merci-file"><b>{f.filename}</b> <span className="small muted">{size(f.size)}</span></span>
              <a className="button secondary merci-btn" href={f.url}><FaDownload aria-hidden /> Télécharger</a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
