// Petites règles de mise en page des textes, partagées par le rendu des pages et les tests.

import { formatXof } from "./money.ts";
import type { SalesPageContent } from "./salespage.ts";

/** Coupe un titre en deux : la partie principale et les derniers mots à mettre en valeur. */
export function splitAccent(title: string): [string, string] {
  const t = title.trim();
  const isWord = (w: string) => /[\p{L}\p{N}]/u.test(w);
  const count = (x: string) => x.split(/\s+/).filter(isWord).length;
  const words = t.split(/\s+/);
  if (words.filter(isWord).length < 4) return [t, ""];
  // Une question suivie d'une courte relance : « … ? Parlons-en. » met la relance en valeur.
  const q = t.match(/^(.+[?!…])\s+([^?!…]+)$/u);
  if (q && count(q[2]) >= 1 && count(q[2]) <= 4) return [q[1].trim(), q[2].trim()];
  for (const sep of [" : ", ", "]) {
    const at = t.lastIndexOf(sep);
    if (at > 0) {
      const tail = t.slice(at + sep.length).trim();
      const n = count(tail);
      if (n >= 2 && n <= 6) return [t.slice(0, at + sep.length).trim(), tail];
    }
  }
  const take = words.filter(isWord).length >= 7 ? 3 : 2;
  let cut = words.length - take;
  // Pas de ponctuation seule en tête de la partie mise en valeur.
  while (cut < words.length - 1 && !isWord(words[cut])) cut++;
  return [words.slice(0, cut).join(" "), words.slice(cut).join(" ")];
}

/** Chiffres clés tirés uniquement du produit lui-même : jamais de résultat ni de nombre d'acheteurs inventé. */
export function keyFacts(c: SalesPageContent, product: { type: "file" | "course"; priceXof: number }): { big: string; label: string }[] {
  const out: { big: string; label: string }[] = [];
  if (c.contents.length) out.push({ big: String(c.contents.length), label: product.type === "course" ? "leçons au programme" : "parties au programme" });
  const days = c.guarantee.match(/(\d{1,3})\s*jours?/i);
  if (days) out.push({ big: `${days[1]} jours`, label: "pour être remboursé si ça ne te va pas" });
  out.push({ big: formatXof(product.priceXof), label: "en une seule fois" });
  out.push({ big: "24 h/24", label: "accès envoyé dès le paiement" });
  if (c.bonus) out.push({ big: "+1", label: "bonus offert" });
  return out.slice(0, 4);
}

