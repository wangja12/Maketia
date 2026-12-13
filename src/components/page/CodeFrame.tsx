"use client";
// Cadre isolé qui affiche une page en code libre (HTML écrit par l'IA du créateur).
// Voir src/lib/core/codepage.ts pour les règles d'isolation.

import { useEffect, useMemo, useRef, useState } from "react";
import { sandboxDocument, type CodeValues } from "@/lib/core/codepage.ts";

const MIN_H = 200;
const MAX_H = 40_000;

export function CodeFrame({ html, values, title, onBuy }: { html: string; values: CodeValues; title: string; onBuy: () => void }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [origin, setOrigin] = useState<string | null>(null);
  const [height, setHeight] = useState(900);

  useEffect(() => setOrigin(window.location.origin), []);
  const doc = useMemo(() => (origin ? sandboxDocument(html, values, origin) : ""), [html, values, origin]);

  useEffect(() => {
    function onMessage(e: MessageEvent) {
      // On n'écoute que notre propre cadre (son origine est opaque : « null »).
      if (!ref.current || e.source !== ref.current.contentWindow) return;
      const d = e.data as { maketia?: string; value?: unknown; y?: unknown } | null;
      if (!d || typeof d !== "object") return;
      if (d.maketia === "acheter") onBuy();
      else if (d.maketia === "hauteur" && typeof d.value === "number" && Number.isFinite(d.value)) {
        setHeight(Math.min(MAX_H, Math.max(MIN_H, Math.round(d.value))));
      } else if (d.maketia === "defiler" && typeof d.y === "number" && Number.isFinite(d.y)) {
        const top = ref.current.getBoundingClientRect().top + window.scrollY;
        window.scrollTo({ top: top + Math.max(0, Math.min(MAX_H, d.y)), behavior: "smooth" });
      }
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [onBuy]);

  return (
    <iframe
      ref={ref}
      className="pg-code"
      title={title}
      // Pas de « allow-same-origin » : le cadre n'a accès à rien de Maketia (cookies, stockage, page autour).
      sandbox="allow-scripts"
      referrerPolicy="no-referrer"
      srcDoc={doc}
      style={{ height }}
    />
  );
}
