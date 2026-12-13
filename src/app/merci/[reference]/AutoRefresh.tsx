"use client";
// Paiement pas encore confirmé : la page se recharge seule toutes les 5 secondes, pendant 3 minutes.
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export function AutoRefresh() {
  const router = useRouter();
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (tries >= 36) return;
    const t = setTimeout(() => {
      router.refresh();
      setTries((n) => n + 1);
    }, 5000);
    return () => clearTimeout(t);
  }, [tries, router]);
  return (
    <p className="small muted" aria-live="polite">
      {tries < 36 ? "Vérification automatique en cours…" : "Toujours rien : recharge la page dans un moment."}
    </p>
  );
}
