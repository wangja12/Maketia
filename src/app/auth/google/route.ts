import { NextResponse } from "next/server";
import { googleAuthUrl, googleEnabled } from "@/lib/auth/google.ts";
import { safeNextPath } from "@/lib/auth/index.ts";
import { toBase64Url } from "@/lib/core/encoding.ts";

/** Envoie la personne vers Google. Un jeton aléatoire (state) protège le retour contre les falsifications. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  if (!googleEnabled()) return NextResponse.redirect(new URL("/connexion?erreur=google", url.origin));
  const state = toBase64Url(crypto.getRandomValues(new Uint8Array(24)));
  const next = safeNextPath(url.searchParams.get("next"));
  const res = NextResponse.redirect(googleAuthUrl(url.origin, state));
  const secure = url.protocol === "https:";
  res.cookies.set("mk_google_state", state, { httpOnly: true, secure, sameSite: "lax", path: "/auth/google", maxAge: 600 });
  res.cookies.set("mk_google_next", next, { httpOnly: true, secure, sameSite: "lax", path: "/auth/google", maxAge: 600 });
  return res;
}
