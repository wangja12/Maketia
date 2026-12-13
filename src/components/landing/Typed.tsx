"use client";
import { useEffect, useState } from "react";

/** Écrit puis efface chaque expression, lettre par lettre. */
export function Typed({ words }: { words: string[] }) {
  const [i, setI] = useState(0);
  const [n, setN] = useState(0);
  const [back, setBack] = useState(false);
  useEffect(() => {
    const word = words[i];
    let delay = back ? 45 : 90;
    if (!back && n === word.length) delay = 1600;
    if (back && n === 0) delay = 300;
    const t = setTimeout(() => {
      if (!back && n === word.length) setBack(true);
      else if (back && n === 0) { setBack(false); setI((i + 1) % words.length); }
      else setN(n + (back ? -1 : 1));
    }, delay);
    return () => clearTimeout(t);
  }, [i, n, back, words]);
  return <span className="typed">{words[i].slice(0, n)}<span className="caret" /></span>;
}
