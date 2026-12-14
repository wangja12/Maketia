import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import path from "node:path";

export const alt = "Maketia : vends tes produits digitaux en Mobile Money";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage() {
  const logo = await readFile(path.join(process.cwd(), "public/brand/maketia-logo@2x.png"));
  const src = `data:image/png;base64,${logo.toString("base64")}`;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "#f4f5f7", color: "#181c39" }}>
        <div style={{ display: "flex", alignItems: "center" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} width={467} height={80} alt="" />
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ fontSize: 72, fontWeight: 700, lineHeight: 1.05, letterSpacing: -2 }}>Vends tes e-books et tes formations</div>
          <div style={{ width: 120, height: 8, borderRadius: 4, background: "#b8219f" }} />
          <div style={{ fontSize: 34, color: "#5f6377" }}>Pages de vente écrites par l'IA · Mobile Money et carte · Livraison automatique</div>
        </div>
        <div style={{ display: "flex", gap: 16 }}>
          {["Wave", "Orange Money", "MTN", "Moov", "Carte"].map((m) => (
            <div key={m} style={{ display: "flex", padding: "10px 22px", borderRadius: 999, background: "#fff", border: "2px solid #e3e4e8", fontSize: 26 }}>{m}</div>
          ))}
        </div>
      </div>
    ),
    size,
  );
}
