"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth/index.ts";
import { one, q } from "@/lib/db/index.ts";
import { cleanPromoCode, parsePromoPercent } from "@/lib/core/promo.ts";

export type PromoResult = { ok: true; message: string } | { ok: false; error: string };

async function own(productId: string) {
  const user = await currentUser();
  if (!user) return redirect("/connexion");
  const p = await one<{ id: string }>`select id from products where id = ${productId} and creator_id = ${user.id}`;
  return p ? user : null;
}

export async function createPromo(_prev: PromoResult | null, fd: FormData): Promise<PromoResult> {
  const productId = String(fd.get("product_id") ?? "");
  if (!(await own(productId))) return { ok: false, error: "Produit introuvable." };
  const code = cleanPromoCode(fd.get("code"));
  if (!code) return { ok: false, error: "Le code fait de 3 à 20 lettres ou chiffres, sans espace." };
  const percent = parsePromoPercent(fd.get("percent"));
  if (percent == null) return { ok: false, error: "La réduction va de 1 à 90 %." };
  const maxRaw = String(fd.get("max_uses") ?? "").trim();
  const max = maxRaw ? Number(maxRaw) : null;
  if (max != null && (!Number.isInteger(max) || max < 1 || max > 100000)) return { ok: false, error: "Le nombre d'utilisations est un nombre entier, ou vide pour illimité." };
  const endRaw = String(fd.get("ends_on") ?? "").trim();
  let expires: string | null = null;
  if (endRaw) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(endRaw)) return { ok: false, error: "Date de fin invalide." };
    const d = new Date(`${endRaw}T23:59:59Z`);
    if (Number.isNaN(d.getTime()) || d <= new Date()) return { ok: false, error: "La date de fin doit être dans le futur." };
    expires = d.toISOString();
  }
  const row = await one<{ id: string }>`
    insert into discounts (product_id, code, percent, kind, max_uses, expires_at)
    values (${productId}, ${code}, ${percent}, 'promo', ${max}, ${expires})
    on conflict (product_id, code) do nothing returning id`;
  if (!row) return { ok: false, error: "Ce code existe déjà pour ce produit." };
  revalidatePath(`/tableau-de-bord/produits/${productId}`);
  return { ok: true, message: `Code ${code} créé : −${percent} %.` };
}

export async function endPromo(fd: FormData) {
  const productId = String(fd.get("product_id") ?? "");
  if (!(await own(productId))) throw new Error("Produit introuvable.");
  await q`update discounts set expires_at = now() where id = ${String(fd.get("id") ?? "")} and product_id = ${productId} and kind = 'promo'`;
  revalidatePath(`/tableau-de-bord/produits/${productId}`);
}
