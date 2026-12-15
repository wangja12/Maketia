import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { googleProfileFromCode } from "@/lib/auth/google.ts";
import { q } from "@/lib/db/index.ts";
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
  const g = await googleProfileFromCode(code, url.origin);
  if (!g) return NextResponse.redirect(new URL("/connexion?erreur=google", url.origin));
  const user = await loginWithVerifiedEmail(g.email);
  // Nom et photo du compte Google : le nom seulement s'il n'en a pas encore choisi un, la photo à chaque fois
  // (elle ne s'affiche que s'il n'a pas envoyé la sienne).
  await q`update profiles set display_name = coalesce(display_name, ${g.name}), google_picture_url = ${g.picture} where id = ${user.id}`
    .catch((e) => console.error("[google] profil", e));
  return NextResponse.redirect(new URL(next, url.origin));
}
