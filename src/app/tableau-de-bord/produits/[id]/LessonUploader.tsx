"use client";
import { useState } from "react";

/** Envoie la vidéo d'une leçon directement à Mux, sans passer par notre serveur. */
export function LessonUploader({ lessonId }: { lessonId: string }) {
  const [progress, setProgress] = useState<number | null>(null);
  const [message, setMessage] = useState("");

  async function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setMessage("");
    const res = await fetch("/api/mux/upload", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lessonId }),
    });
    const data = (await res.json()) as { url?: string; error?: string };
    if (!data.url) {
      setMessage(data.error ?? "Impossible de préparer l'envoi.");
      return;
    }
    await new Promise<void>((resolve) => {
      const xhr = new XMLHttpRequest();
      xhr.open("PUT", data.url!);
      xhr.upload.onprogress = (ev) => ev.lengthComputable && setProgress(Math.round((ev.loaded / ev.total) * 100));
      xhr.onload = () => {
        setMessage(xhr.status < 300 ? "Vidéo envoyée. Elle sera prête dans quelques minutes." : `Échec de l'envoi (${xhr.status}).`);
        resolve();
      };
      xhr.onerror = () => {
        setMessage("La connexion a coupé pendant l'envoi. Réessaie.");
        resolve();
      };
      xhr.send(file);
    });
    setProgress(null);
  }

  return (
    <span>
      <input type="file" accept="video/*" onChange={onChange} disabled={progress !== null} style={{ maxWidth: 260 }} />
      {progress !== null && <span className="small"> {progress} %</span>}
      {message && <span className="small muted"> {message}</span>}
    </span>
  );
}
