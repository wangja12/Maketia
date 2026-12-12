import { NextResponse } from "next/server";
import { consumeLoginLink, startSession } from "@/lib/auth/index.ts";

/** Retour du lien de connexion reçu par e-mail. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const result = await consumeLoginLink(url.searchParams.get("t") ?? "");
  if (!result) return NextResponse.redirect(new URL("/connexion?erreur=lien", url.origin));
  await startSession(result.user);
  return NextResponse.redirect(new URL(result.next, url.origin));
}
