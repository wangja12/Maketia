import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { themeById } from "@/lib/core/design.ts";
import { Planche } from "./Planche.tsx";

export const metadata: Metadata = { title: "Styles d'icônes", robots: { index: false, follow: false } };

/** Page interne : compare trois styles d'icônes sur le bandeau des engagements. Absente en production. */
export default function Page() {
  if (process.env.VERCEL_ENV === "production") notFound();
  return <Planche accent={themeById("corail").accent} />;
}
