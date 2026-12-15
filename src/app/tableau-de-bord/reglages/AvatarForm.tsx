"use client";
// Choix de la photo de profil. L'image est recadrée en carré et réduite ici (512 px) avant l'envoi.
import { useRef, useState } from "react";
import { removeAvatar, saveAvatar } from "../avatar-actions.ts";

async function squareJpeg(file: File): Promise<Blob | null> {
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) return null;
  const side = Math.min(bmp.width, bmp.height);
  const out = Math.min(512, side);
  const c = document.createElement("canvas");
  c.width = out;
  c.height = out;
  c.getContext("2d")?.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, out, out);
  return await new Promise<Blob | null>((res) => c.toBlob((b) => res(b), "image/jpeg", 0.85));
}

export function AvatarForm({ src, initial, own }: { src: string | null; initial: string; own: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(src);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <div className="avatar-edit">
      {preview ? (
        <img src={preview} alt="Ta photo de profil" className="avatar-lg" referrerPolicy="no-referrer" width={72} height={72} />
      ) : (
        <span className="avatar-lg avatar-letter" aria-hidden>{initial}</span>
      )}
      <div className="avatar-edit-actions">
        <form
          action={async () => {
            const f = input.current?.files?.[0];
            if (!f) return;
            setErr(null);
            const blob = await squareJpeg(f);
            if (!blob) { setErr("Cette image ne s'ouvre pas. Essaie une photo JPEG ou PNG."); return; }
            setBusy(true);
            const fd = new FormData();
            fd.set("photo", blob, "photo.jpg");
            await saveAvatar(fd);
            setBusy(false);
          }}
        >
          <input
            ref={input}
            id="photo"
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(e) => {
              const f = e.currentTarget.files?.[0];
              if (f) { setPreview(URL.createObjectURL(f)); e.currentTarget.form?.requestSubmit(); }
            }}
          />
          <label htmlFor="photo" className="button secondary ds-small-btn" aria-disabled={busy}>{busy ? "Envoi…" : src ? "Changer la photo" : "Ajouter une photo"}</label>
        </form>
        {own && (
          <form action={removeAvatar}>
            <button type="submit" className="linklike small">Retirer ma photo</button>
          </form>
        )}
        {err && <p className="error small">{err}</p>}
      </div>
    </div>
  );
}
