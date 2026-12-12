"use client";
import { useState } from "react";
import { browserClient } from "@/lib/supabase/browser.ts";
import { registerFile } from "../../actions.ts";

/** Envoie le fichier directement dans le stockage privé, dans le dossier du créateur. */
export function FileUploader({ productId, userId, isBump = false }: { productId: string; userId: string; isBump?: boolean }) {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setStatus(`Envoi de ${file.name}…`);
    const safeName = file.name.normalize("NFD").replace(/[^\w.\-]+/g, "_");
    const path = `${userId}/${productId}/${crypto.randomUUID()}-${safeName}`;
    const { error } = await browserClient().storage.from("product-files").upload(path, file, { upsert: false });
    if (error) {
      setStatus(`Échec de l'envoi : ${error.message}`);
      setBusy(false);
      return;
    }
    await registerFile({ productId, storagePath: path, filename: file.name, size: file.size, isBump });
    setStatus(`${file.name} est en ligne.`);
    setBusy(false);
    e.target.value = "";
  }

  return (
    <div>
      <input type="file" onChange={onChange} disabled={busy} />
      {status && <p className="small muted">{status}</p>}
    </div>
  );
}
