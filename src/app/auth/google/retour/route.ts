import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { googleEmailFromCode } from "@/lib/auth/google.ts";
import { loginWithVerifiedEmail, safeNextPath } from "@/lib/auth/index.ts";
import { safeEqual } from "@/lib/core/encoding.ts";

/** Retour de Google après le choix du compte. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const store = await cookies();
  const expected = store.get("mk_google_state")?.value ?? "";
  const next = safeNextPath(store.get("mk_google_next")?.value);
  store.delete({ name: "mk_google_state", path: "/auth/google" });
  store.delete({ name: "mk_google_next", path: "/auth/google" });

  const state = url.searchParams.get("state") ?? "";
  const code = url.searchParams.get("code");
  if (!code || !expected || !safeEqual(state, expected)) {
    return NextResponse.redirect(new URL("/connexion?erreur=google", url.origin));
  }
  const email = await googleEmailFromCode(code, url.origin);
  if (!email) return NextResponse.redirect(new URL("/connexion?erreur=google", url.origin));
  await loginWithVerifiedEmail(email);
  return NextResponse.redirect(new URL(next, url.origin));
}
