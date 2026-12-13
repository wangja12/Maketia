import "server-only";
// Accès direct à une formation juste après le paiement, sans attendre un e-mail de connexion.
// La page de remerciement (dont l'adresse secrète n'est connue que de l'acheteur) pose un cookie signé
// qui n'ouvre QUE cette formation : ce n'est pas une session, il ne donne accès à aucun compte.

import { cookies } from "next/headers";
import { one } from "../db/index.ts";
import { env, siteUrl } from "../env.ts";
import { signToken, verifyToken, type TokenPayload } from "../core/tokens.ts";

const DAYS = 30;
interface PassClaims extends TokenPayload {
  g: string; // accès (access grant)
  p: string; // produit
}

const cookieName = (productId: string) => `mk_cours_${productId.replace(/[^a-f0-9]/gi, "")}`;

export async function setCoursePass(grantId: string, productId: string): Promise<void> {
  const exp = Math.floor(Date.now() / 1000) + DAYS * 86_400;
  const token = await signToken({ exp, g: grantId, p: productId } satisfies PassClaims, env("SESSION_SECRET"));
  (await cookies()).set(cookieName(productId), token, {
    httpOnly: true,
    secure: siteUrl().startsWith("https://"),
    sameSite: "lax",
    path: "/",
    maxAge: DAYS * 86_400,
  });
}

/** L'accès ouvert par le cookie pour cette formation, s'il est valable et n'a pas été retiré. */
export async function coursePass(productId: string): Promise<{ grantId: string; email: string } | null> {
  const token = (await cookies()).get(cookieName(productId))?.value;
  if (!token || !process.env.SESSION_SECRET) return null;
  const c = await verifyToken<PassClaims>(token, env("SESSION_SECRET"));
  if (!c || c.p !== productId || typeof c.g !== "string") return null;
  const g = await one<{ id: string; buyer_email: string }>`
    select id, buyer_email from access_grants where id = ${c.g} and product_id = ${productId} and not revoked`;
  return g ? { grantId: g.id, email: g.buyer_email } : null;
}
