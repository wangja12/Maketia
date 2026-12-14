"use client";
// Bannière promo en haut de la page de vente, avec un compte à rebours si le créateur a fixé une fin.
import { useEffect, useState } from "react";
import { countdownParts, type Banner } from "@/lib/core/selling.ts";

const two = (n: number) => String(n).padStart(2, "0");

export function PromoBanner({ banner }: { banner: Banner }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (!banner.endsAt) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [banner.endsAt]);
  const left = banner.endsAt && now ? countdownParts(banner.endsAt, now) : null;
  if (banner.endsAt && now && !left) return null;
  return (
    <div className="promo-bar" role="region" aria-label="Offre en cours">
      <span>{banner.text}</span>
      {left && (
        <span className="promo-count" aria-live="off">
          {left.d > 0 && <>{left.d} j </>}
          {two(left.h)} h {two(left.m)} min {two(left.s)} s
        </span>
      )}
    </div>
  );
}
