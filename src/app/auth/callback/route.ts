import { NextResponse } from "next/server";
import { serverClient } from "@/lib/supabase/server.ts";

/** Retour du lien magique reçu par e-mail. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const next = url.searchParams.get("next") ?? "/tableau-de-bord";
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/tableau-de-bord";
  if (code) {
    const supabase = await serverClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(safeNext, url.origin));
  }
  return NextResponse.redirect(new URL("/connexion?erreur=lien", url.origin));
}
