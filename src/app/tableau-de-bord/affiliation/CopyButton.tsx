"use client";
import { useState } from "react";
import { FaCheck, FaCopy } from "react-icons/fa6";

export function CopyButton({ text, label = "Copier" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setDone(true);
      setTimeout(() => setDone(false), 2000);
    } catch {
      window.prompt("Copie ce texte :", text);
    }
  }
  return (
    <button type="button" className="secondary small-btn" onClick={copy} aria-live="polite">
      {done ? <><FaCheck aria-hidden /> Copié</> : <><FaCopy aria-hidden /> {label}</>}
    </button>
  );
}
