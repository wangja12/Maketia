"use client";
import { useState } from "react";
import { upload } from "@vercel/blob/client";
import { registerFile } from "../../actions.ts";

/** Envoi direct sur le serveur (mode disque), avec la progression. */
function putToDisk(productId: string, file: File, onProgress: (p: number) => void): Promise<string> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", `/api/fichiers/disque?produit=${encodeURIComponent(productId)}&nom=${encodeURIComponent(file.name)}`);
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress((e.loaded / e.total) * 100); };
    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText) as { pathname?: string; error?: string };
        if (xhr.status >= 200 && xhr.status < 300 && data.pathname) resolve(data.pathname);
        else reject(new Error(data.error || `erreur ${xhr.status}`));
      } catch {
        reject(new Error(`erreur ${xhr.status}`));
      }
    };
    xhr.onerror = () => reject(new Error("connexion interrompue"));
    xhr.send(file);
  });
}

/** Envoie le fichier dans le stockage privé, dans le dossier du créateur. */
export function FileUploader({ productId, userId, isBump = false, driver = "blob" }: { productId: string; userId: string; isBump?: boolean; driver?: "blob" | "disk" }) {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    setBusy(true);
    setStatus(`Envoi de ${file.name}…`);
    const progress = (p: number) => setStatus(`Envoi de ${file.name}… ${Math.round(p)} %`);
    try {
      let storagePath: string;
      if (driver === "disk") {
        storagePath = await putToDisk(productId, file, progress);
      } else {
        const safeName = file.name.normalize("NFD").replace(/[^\w.\-]+/g, "_");
        const blob = await upload(`produits/${userId}/${productId}/${safeName}`, file, {
          access: "private",
          handleUploadUrl: "/api/fichiers/upload",
          multipart: file.size > 50 * 1024 * 1024,
          onUploadProgress: ({ percentage }: { percentage: number }) => progress(percentage),
        });
        storagePath = blob.pathname;
      }
      await registerFile({ productId, storagePath, filename: file.name, size: file.size, isBump });
      setStatus(`${file.name} est en ligne.`);
      input.value = "";
    } catch (err) {
      setStatus(`Échec de l'envoi : ${err instanceof Error ? err.message : "erreur inconnue"}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <input type="file" onChange={onChange} disabled={busy} />
      {status && <p className="small muted">{status}</p>}
    </div>
  );
}
