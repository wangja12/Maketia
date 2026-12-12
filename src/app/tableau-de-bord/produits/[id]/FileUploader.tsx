"use client";
import { useState } from "react";
import { upload } from "@vercel/blob/client";
import { registerFile } from "../../actions.ts";

/** Envoie le fichier directement dans le stockage privé (Vercel Blob), dans le dossier du créateur. */
export function FileUploader({ productId, userId, isBump = false }: { productId: string; userId: string; isBump?: boolean }) {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    setBusy(true);
    setStatus(`Envoi de ${file.name}…`);
    const safeName = file.name.normalize("NFD").replace(/[^\w.\-]+/g, "_");
    try {
      const blob = await upload(`produits/${userId}/${productId}/${safeName}`, file, {
        access: "private",
        handleUploadUrl: "/api/fichiers/upload",
        multipart: file.size > 50 * 1024 * 1024,
        onUploadProgress: ({ percentage }: { percentage: number }) => setStatus(`Envoi de ${file.name}… ${Math.round(percentage)} %`),
      });
      await registerFile({ productId, storagePath: blob.pathname, filename: file.name, size: file.size, isBump });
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
