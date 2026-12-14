"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth/index.ts";
import { one, q } from "@/lib/db/index.ts";
import { parsePriceXof } from "@/lib/core/validation.ts";
import { DELAYS, MAX_AUTOMATIONS, MAX_FIELDS, campaignCode, type Trigger } from "@/lib/core/selling.ts";

// Réglages « Vendre plus » d'un produit : chaque action vérifie que le produit appartient à la personne connectée.

async function own(productId: string) {
  const user = await currentUser();
  if (!user) return redirect("/connexion");
  const p = await one<{ id: string; price_xof: number }>`select id, price_xof from products where id = ${productId} and creator_id = ${user.id}`;
  if (!p) throw new Error("Produit introuvable.");
  return p;
}

function str(fd: FormData, k: string, max = 300): string {
  return String(fd.get(k) ?? "").trim().slice(0, max);
}

/** Date saisie (AAAA-MM-JJ) : la fin de ce jour-là, à l'heure d'Abidjan (UTC). */
function dateField(v: string): string | null {
  if (!v) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new Error("Date invalide.");
  const d = new Date(`${v}T23:59:59Z`);
  if (!Number.isFinite(d.getTime())) throw new Error("Date invalide.");
  return d.toISOString();
}

export async function saveSelling(fd: FormData) {
  const id = str(fd, "id", 64);
  const p = await own(id);

  const saleRaw = str(fd, "sale_price", 20);
  const sale = saleRaw ? parsePriceXof(saleRaw) : null;
  if (sale != null && sale >= p.price_xof) throw new Error("Le prix promo doit être plus bas que le prix normal.");
  const saleEnds = dateField(str(fd, "sale_ends_at", 20));
  const renew = Math.min(90, Math.max(0, Number(str(fd, "sale_renew_days", 3)) || 0)) || null;

  const bannerText = str(fd, "banner_text", 140);
  const bannerMode = str(fd, "banner_until", 10);
  const banner = bannerText
    ? { text: bannerText, untilSaleEnd: bannerMode === "sale", endsAt: bannerMode === "date" ? dateField(str(fd, "banner_ends_at", 20)) : null }
    : null;

  const limitRaw = Number(str(fd, "sales_limit", 7));
  const limit = Number.isFinite(limitRaw) && limitRaw >= 1 ? Math.min(1_000_000, Math.round(limitRaw)) : null;
  const display = ["hidden", "rounded", "exact"].includes(str(fd, "sales_count_display", 10)) ? str(fd, "sales_count_display", 10) : "hidden";

  const fields = [];
  for (let i = 1; i <= MAX_FIELDS; i++) {
    const label = str(fd, `field_${i}_label`, 80);
    if (!label) continue;
    const type = str(fd, `field_${i}_type`, 10);
    fields.push({ label, type: type === "tel" || type === "email" ? type : "text", required: fd.get(`field_${i}_required`) === "on" });
  }

  await q`
    update products set
      sale_price_xof = ${sale}, sale_ends_at = ${saleEnds}, sale_renew_days = ${renew},
      banner = ${banner ? JSON.stringify(banner) : null}::jsonb,
      sales_limit = ${limit}, sales_count_display = ${display}, unlisted = ${fd.get("unlisted") === "on"},
      after_purchase = ${str(fd, "after_purchase", 2000) || null},
      checkout_fields = ${fields.length ? JSON.stringify(fields) : null}::jsonb,
      updated_at = now()
    where id = ${id}`;
  revalidatePath(`/tableau-de-bord/produits/${id}`);
}

export async function addCampaign(fd: FormData) {
  const id = str(fd, "id", 64);
  await own(id);
  const name = str(fd, "name", 60);
  if (!name) throw new Error("Donne un nom à ta campagne (par exemple « Pub TikTok décembre »).");
  let code = campaignCode(name);
  const taken = await one<{ n: number }>`select count(*)::int as n from campaigns where product_id = ${id} and code like ${code + "%"}`;
  if (taken?.n) code = `${code}-${taken.n + 1}`;
  await q`insert into campaigns (product_id, name, code) values (${id}, ${name}, ${code}) on conflict do nothing`;
  revalidatePath(`/tableau-de-bord/produits/${id}`);
}

export async function deleteCampaign(fd: FormData) {
  const id = str(fd, "id", 64);
  await own(id);
  await q`delete from campaigns where id::text = ${str(fd, "campaign", 64)} and product_id = ${id}`;
  revalidatePath(`/tableau-de-bord/produits/${id}`);
}

export async function addAutomation(fd: FormData) {
  const id = str(fd, "id", 64);
  await own(id);
  const n = await one<{ n: number }>`select count(*)::int as n from automations where product_id = ${id}`;
  if ((n?.n ?? 0) >= MAX_AUTOMATIONS) throw new Error(`${MAX_AUTOMATIONS} messages automatiques au plus par produit.`);
  const trigger = str(fd, "trigger", 12) as Trigger;
  if (!["paid", "abandoned", "failed"].includes(trigger)) throw new Error("Choisis quand envoyer le message.");
  const delay = Number(str(fd, "delay_hours", 4));
  if (!DELAYS.some((d) => d.hours === delay)) throw new Error("Délai inconnu.");
  const subject = str(fd, "subject", 150);
  const body = str(fd, "body", 3000);
  if (!subject || !body) throw new Error("Écris l'objet et le message.");
  await q`insert into automations (product_id, trigger, delay_hours, subject, body) values (${id}, ${trigger}, ${delay}, ${subject}, ${body})`;
  revalidatePath(`/tableau-de-bord/produits/${id}`);
}

export async function toggleAutomation(fd: FormData) {
  const id = str(fd, "id", 64);
  await own(id);
  await q`update automations set active = not active where id::text = ${str(fd, "automation", 64)} and product_id = ${id}`;
  revalidatePath(`/tableau-de-bord/produits/${id}`);
}

export async function deleteAutomation(fd: FormData) {
  const id = str(fd, "id", 64);
  await own(id);
  await q`delete from automations where id::text = ${str(fd, "automation", 64)} and product_id = ${id}`;
  revalidatePath(`/tableau-de-bord/produits/${id}`);
}
