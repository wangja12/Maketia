import { ImageResponse } from "next/og";

export const alt = "Maketia : vends tes produits digitaux en Mobile Money";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "#f4f5f7", color: "#181c39" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20, fontSize: 44, fontWeight: 700 }}>
          <div style={{ width: 72, height: 72, borderRadius: 18, background: "#0073ba", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}>M</div>
          Maketia
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ fontSize: 72, fontWeight: 700, lineHeight: 1.05, letterSpacing: -2 }}>Vends tes e-books et tes formations</div>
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
