"use server";
import { headers } from "next/headers";
import { clientIp } from "@/lib/services/ratelimit.ts";
import { requestBuyerCode, verifyBuyerCode } from "@/lib/services/buyer-access.ts";

export async function askCode(identifier: string) {
  return requestBuyerCode(String(identifier).slice(0, 254), clientIp(await headers()));
}

export async function checkCode(ticket: string, code: string) {
  return verifyBuyerCode(String(ticket).slice(0, 2000), String(code).slice(0, 20));
}

/**
 * Avis d'un acheteur sur une commande payée. La session prouve l'adresse e-mail : seule une commande
 * payée avec cette adresse peut recevoir un avis, et un seul (le renvoyer le modifie).
 */
export async function saveReview(input: { reference: string; rating: number; body: string; name: string }): Promise<{ ok: true } | { ok: false; error: string }> {
  const { currentUser } = await import("@/lib/auth/index.ts");
  const { one, q } = await import("@/lib/db/index.ts");
  const { cleanReviewText, parseRating, REVIEW_NAME_MAX } = await import("@/lib/core/reviews.ts");
  const { revalidatePath } = await import("next/cache");
  const user = await currentUser();
  if (!user) return { ok: false, error: "Connecte-toi d'abord avec ton e-mail d'achat." };
  const rating = parseRating(input.rating);
  if (!rating) return { ok: false, error: "Choisis une note de 1 à 5 étoiles." };
  const body = cleanReviewText(String(input.body ?? ""));
  if (body.length < 3) return { ok: false, error: "Écris quelques mots sur ce que tu as pensé du produit." };
  const name = cleanReviewText(String(input.name ?? ""), REVIEW_NAME_MAX).replace(/\n/g, " ");
  if (!name) return { ok: false, error: "Indique le nom à afficher, par exemple ton prénom." };
  if (/@|https?:\/\/|www\./i.test(name)) return { ok: false, error: "Le nom affiché ne peut pas contenir d'e-mail ni de lien." };
  const order = await one<{ id: string; product_id: string }>`
    select id, product_id from orders
    where reference = ${String(input.reference).slice(0, 80)} and lower(buyer_email) = ${user.email.toLowerCase()}
      and status = 'paid' and kind = 'main'`;
  if (!order) return { ok: false, error: "Commande introuvable avec ton adresse." };
  await q`
    insert into reviews (order_id, product_id, rating, body, display_name)
    values (${order.id}, ${order.product_id}, ${rating}, ${body}, ${name})
    on conflict (order_id) do update set rating = excluded.rating, body = excluded.body, display_name = excluded.display_name, updated_at = now()`;
  revalidatePath("/mes-achats");
  return { ok: true };
}
