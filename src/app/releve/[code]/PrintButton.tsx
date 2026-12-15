"use client";
import { FaPrint } from "react-icons/fa6";

export function PrintButton() {
  return (
    <button type="button" className="secondary print-hide ds-small-btn" onClick={() => window.print()}>
      <FaPrint aria-hidden /> Enregistrer en PDF
    </button>
  );
}
