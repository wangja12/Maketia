import { NextResponse } from "next/server";
import { one, q } from "@/lib/db/index.ts";
import { ATTRIBUTION_DAYS, isAffiliateCode } from "@/lib/core/affiliation.ts";
import { clientIp, overLimit } from "@/lib/services/ratelimit.ts";

/**
 * Lien d'affilié : /a/<code>. Garde le code 30 jours (le dernier lien cliqué compte), puis ouvre la page du produit.
 * Un clic n'est compté qu'une fois par heure et par adresse IP, pour que les chiffres de l'affilié restent justes.
 */
export async function GET(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const home = new URL("/", req.url);
  if (!isAffiliateCode(code)) return NextResponse.redirect(home);
  const link = await one<{ id: string; slug: string; status: string; blocked: boolean }>`
    select l.id, p.slug, p.status, l.blocked from affiliate_links l join products p on p.id = l.product_id where l.code = ${code}`;
  if (!link || link.status !== "published") return NextResponse.redirect(home);

  const target = new URL(`/p/${link.slug}`, req.url);
  const source = new URL(req.url).searchParams.get("src");
  target.searchParams.set("src", source === "depart" ? "depart" : "affilie");
  // Les identifiants de clic des annonces suivent le visiteur jusqu'à la page.
  for (const k of ["fbclid", "ttclid", "gclid", "utm_source", "utm_medium", "utm_campaign"]) {
    const v = new URL(req.url).searchParams.get(k);
    if (v && v.length <= 300) target.searchParams.set(k, v);
  }
  const res = NextResponse.redirect(target, 302);
  if (link.blocked) return res;

  res.cookies.set("mk_aff", code, {
    httpOnly: true,
    sameSite: "lax",
    secure: target.protocol === "https:",
    path: "/",
    maxAge: ATTRIBUTION_DAYS * 86_400,
  });
  res.headers.set("Cache-Control", "no-store");
  res.headers.set("Referrer-Policy", "no-referrer");
  if (!(await overLimit("aff-click", `${clientIp(req.headers)}:${code}`, 1, 60))) {
    await q`update affiliate_links set clicks = clicks + 1 where id = ${link.id}`;
  }
  return res;
}
