"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth/index.ts";
import { one, q } from "@/lib/db/index.ts";
import { encryptSecret } from "@/lib/core/cryptobox.ts";
import { env, siteUrl } from "@/lib/env.ts";
import { sendMail } from "@/lib/services/email.ts";
import type { CreationKind } from "@/lib/core/made-to-order.ts";

// Réglages des produits personnalisés ou faits sur commande, et suivi des commandes dont la création a échoué.

async function ownProduct(productId: string) {
  const user = await currentUser();
  if (!user) return redirect("/connexion");
  const p = await one<{ id: string }>`select id from products where id = ${productId} and creator_id = ${user.id}`;
  if (!p) throw new Error("Produit introuvable.");
  return user;
}

function str(fd: FormData, k: string, max = 600): string {
  return String(fd.get(k) ?? "").trim().slice(0, max);
}

export async function saveMadeToOrder(fd: FormData) {
  const id = str(fd, "id", 64);
  await ownProduct(id);
  const nameLabel = fd.get("personal_on") === "on" ? str(fd, "personal_label", 60) || "Prénom de l'enfant" : "";
  const kind = str(fd, "creation_kind", 20);
  const creation = kind === "visit_video" || kind === "images"
    ? { kind: kind as CreationKind, inputLabel: str(fd, "creation_input_label", 80) || "Le plan de ta maison (PDF ou image)", instruction: str(fd, "creation_instruction", 600) }
    : null;
  await q`
    update products set personalization = ${nameLabel ? JSON.stringify({ label: nameLabel }) : null}::jsonb,
           creation = ${creation ? JSON.stringify(creation) : null}::jsonb, updated_at = now()
    where id = ${id}`;

  // La clé Gemini du créateur : vérifiée auprès de Google, chiffrée, jamais renvoyée au navigateur.
  const key = str(fd, "gemini_key", 200);
  if (key) {
    if (!/^[A-Za-z0-9_\-]{30,}$/.test(key)) throw new Error("Cette clé Gemini n'a pas la bonne forme. Copie-la depuis Google AI Studio.");
    const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1", {
      headers: { "x-goog-api-key": key },
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    }).catch(() => null);
    if (res && (res.status === 400 || res.status === 401 || res.status === 403)) throw new Error("Google refuse cette clé. Vérifie-la dans Google AI Studio.");
    const boxed = await encryptSecret(key, env("ENCRYPTION_KEY"));
    await q`update products set creation_key_enc = ${boxed} where id = ${id}`;
  }
  if (fd.get("gemini_remove") === "on") await q`update products set creation_key_enc = null where id = ${id}`;
  revalidatePath(`/tableau-de-bord/produits/${id}`);
}

async function ownJob(jobId: string) {
  const user = await currentUser();
  if (!user) return redirect("/connexion");
  const job = await one<{ id: string; product_id: string; order_id: string }>`
    select j.id, j.product_id, j.order_id from creation_jobs j join products p on p.id = j.product_id
    where j.id = ${jobId} and p.creator_id = ${user.id}`;
  if (!job) throw new Error("Commande introuvable.");
  return job;
}

/** Relance une création qui a échoué (après avoir corrigé la clé ou le crédit Gemini, par exemple). */
export async function retryCreation(fd: FormData) {
  const job = await ownJob(str(fd, "job", 64));
  await q`update creation_jobs set status = 'queued', attempts = 0, error = null, locked_until = null, finished_at = null, updated_at = now() where id = ${job.id}`;
  revalidatePath(`/tableau-de-bord/produits/${job.product_id}`);
}

/** Plan B : le créateur a fait la commande à la main et donne le lien où l'acheteur la récupère. */
export async function deliverByHand(fd: FormData) {
  const job = await ownJob(str(fd, "job", 64));
  const link = str(fd, "link", 500);
  if (!/^https:\/\/[^\s]+$/.test(link)) throw new Error("Donne un lien qui commence par https:// (Google Drive, WeTransfer…).");
  await q`
    update creation_jobs set status = 'delivered', finished_at = now(), locked_until = null, updated_at = now(),
           state = coalesce(state, '{}'::jsonb) || ${JSON.stringify({ manualLink: link })}::jsonb
    where id = ${job.id}`;
  const o = await one<{ reference: string; buyer_email: string; buyer_name: string | null; title: string }>`
    select o.reference, o.buyer_email, o.buyer_name, p.title from orders o join products p on p.id = o.product_id where o.id = ${job.order_id}`;
  if (o) {
    await sendMail({
      to: o.buyer_email,
      subject: `C'est prêt : ${o.title}`,
      text: `Bonjour${o.buyer_name ? " " + o.buyer_name : ""},\n\nTa commande « ${o.title} » est prête.\n\nRécupère-la ici : ${siteUrl()}/merci/${o.reference}`,
    }).catch((e) => console.error("[livraison]", e));
  }
  revalidatePath(`/tableau-de-bord/produits/${job.product_id}`);
}
