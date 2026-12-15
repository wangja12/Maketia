"use client";
// Envoi de la pièce d'identité. Une photo prise au téléphone est réduite ici avant l'envoi (moins de données mobiles).
import { useRef, useState } from "react";
import { submitKyc } from "../kyc-actions.ts";

async function shrink(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/")) return file;
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) return file;
  const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext("2d")?.drawImage(bmp, 0, 0, c.width, c.height);
  return await new Promise<Blob>((res) => c.toBlob((b) => res(b ?? file), "image/jpeg", 0.82));
}

export function KycForm() {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form
      action={async () => {
        const f = input.current?.files?.[0];
        if (!f) return;
        setBusy(true);
        const fd = new FormData();
        fd.set("piece", await shrink(f), "piece");
        await submitKyc(fd);
        setBusy(false);
      }}
    >
      <label htmlFor="piece">Photo de ta carte d'identité ou de ton passeport (ou PDF)</label>
      <input ref={input} id="piece" type="file" accept="image/*,application/pdf" required />
      <button type="submit" disabled={busy} style={{ marginTop: 12 }}>{busy ? "Envoi…" : "Envoyer ma pièce"}</button>
    </form>
  );
}
