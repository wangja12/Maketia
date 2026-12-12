"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { serverClient } from "@/lib/supabase/server.ts";
import { adminClient } from "@/lib/supabase/admin.ts";
import { parsePriceXof, requireText, normalizePhone } from "@/lib/core/validation.ts";
import { uniqueSlug } from "@/lib/core/slug.ts";
import { evenWeights } from "@/lib/core/abtest.ts";
import { auditContent, type Angle, type ProductBrief, type SalesPageContent } from "@/lib/core/salespage.ts";
import { encryptSecret } from "@/lib/core/cryptobox.ts";
import { generateSalesPage, GenerationError } from "@/lib/services/ai.ts";
import { decideProposal } from "@/lib/services/proposals.ts";
import { connectPayout } from "@/lib/services/payout-setup.ts";
import { env } from "@/lib/env.ts";

async function requireUser() {
  const supabase = await serverClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/connexion");
  return { supabase, user: data.user };
}

function str(fd: FormData, k: string): string {
  return String(fd.get(k) ?? "").trim();
}

function productPath(id: string) {
  return `/tableau-de-bord/produits/${id}`;
}

// Produits -----------------------------------------------------------------------------------

export async function createProduct(fd: FormData) {
  const { supabase, user } = await requireUser();
  const type = str(fd, "type") === "course" ? "course" : "file";
  const title = requireText(fd.get("title"), "Titre", 120);
  const price = parsePriceXof(fd.get("price"));
  const brief = {
    audience: requireText(fd.get("audience"), "Pour qui", 500),
    problem: requireText(fd.get("problem"), "Problème", 800),
    result: requireText(fd.get("result"), "Résultat", 800),
    bonus: str(fd, "bonus") || null,
  };
  const slug = uniqueSlug(title, crypto.randomUUID().slice(0, 4));
  const { data, error } = await supabase
    .from("products")
    .insert({ creator_id: user.id, type, title, price_xof: price, slug, brief })
    .select("id")
    .single();
  if (error || !data) throw new Error("Impossible de créer le produit.");
  if (type === "course") {
    await supabase.from("course_modules").insert({ product_id: data.id, title: "Module 1", position: 0 });
  }
  redirect(productPath(data.id));
}

export async function updateProduct(fd: FormData) {
  const { supabase } = await requireUser();
  const id = str(fd, "id");
  const bumpPrice = str(fd, "bump_price");
  const update = {
    title: requireText(fd.get("title"), "Titre", 120),
    price_xof: parsePriceXof(fd.get("price")),
    brief: {
      audience: requireText(fd.get("audience"), "Pour qui", 500),
      problem: requireText(fd.get("problem"), "Problème", 800),
      result: requireText(fd.get("result"), "Résultat", 800),
      bonus: str(fd, "bonus") || null,
    },
    bump_title: str(fd, "bump_title") || null,
    bump_description: str(fd, "bump_description") || null,
    bump_price_xof: bumpPrice ? parsePriceXof(bumpPrice) : null,
    coaching_offer_url: str(fd, "coaching_offer_url") || null,
    autopilot: fd.get("autopilot") === "on",
    download_ttl_hours: Math.min(720, Math.max(1, Number(str(fd, "download_ttl_hours")) || 24)),
    download_max: Math.min(100, Math.max(1, Number(str(fd, "download_max")) || 5)),
    updated_at: new Date().toISOString(),
  };
  if (update.coaching_offer_url && !/^https:\/\//.test(update.coaching_offer_url)) {
    throw new Error("Le lien de coaching doit commencer par https://");
  }
  await supabase.from("products").update(update).eq("id", id);
  revalidatePath(productPath(id));
}

export async function setProductStatus(fd: FormData) {
  const { supabase } = await requireUser();
  const id = str(fd, "id");
  const status = str(fd, "status");
  if (!["draft", "published", "archived"].includes(status)) throw new Error("Statut inconnu.");
  if (status === "published") {
    const { count } = await supabase.from("page_variants").select("id", { count: "exact", head: true }).eq("product_id", id).in("status", ["active", "winner"]);
    if (!count) throw new Error("Génère au moins une page de vente avant de publier.");
  }
  await supabase.from("products").update({ status, updated_at: new Date().toISOString() }).eq("id", id);
  revalidatePath(productPath(id));
}

// Fichiers et formation -------------------------------------------------------------------------

/** Enregistre un fichier déjà envoyé dans le stockage par le navigateur du créateur. */
export async function registerFile(input: { productId: string; storagePath: string; filename: string; size: number; isBump: boolean }) {
  const { supabase, user } = await requireUser();
  if (!input.storagePath.startsWith(`${user.id}/${input.productId}/`)) throw new Error("Chemin de fichier invalide.");
  await supabase.from("product_files").insert({
    product_id: input.productId,
    storage_path: input.storagePath,
    filename: input.filename.slice(0, 200),
    size_bytes: input.size,
    is_bump: input.isBump,
  });
  revalidatePath(productPath(input.productId));
}

export async function deleteFile(fd: FormData) {
  const { supabase } = await requireUser();
  const id = str(fd, "id");
  const { data: file } = await supabase.from("product_files").select("id, product_id, storage_path").eq("id", id).single();
  if (!file) return;
  await supabase.storage.from("product-files").remove([file.storage_path]);
  await supabase.from("product_files").delete().eq("id", id);
  revalidatePath(productPath(file.product_id));
}

export async function addModule(fd: FormData) {
  const { supabase } = await requireUser();
  const productId = str(fd, "product_id");
  const { count } = await supabase.from("course_modules").select("id", { count: "exact", head: true }).eq("product_id", productId);
  await supabase.from("course_modules").insert({ product_id: productId, title: requireText(fd.get("title"), "Titre du module", 120), position: count ?? 0 });
  revalidatePath(productPath(productId));
}

export async function addLesson(fd: FormData) {
  const { supabase } = await requireUser();
  const productId = str(fd, "product_id");
  const moduleId = str(fd, "module_id");
  const { count } = await supabase.from("lessons").select("id", { count: "exact", head: true }).eq("module_id", moduleId);
  await supabase.from("lessons").insert({
    product_id: productId,
    module_id: moduleId,
    title: requireText(fd.get("title"), "Titre de la leçon", 160),
    summary: str(fd, "summary") || null,
    position: count ?? 0,
  });
  revalidatePath(productPath(productId));
}

// Pages de vente ----------------------------------------------------------------------------------

export async function generateVariants(fd: FormData): Promise<void> {
  const { supabase } = await requireUser();
  const productId = str(fd, "product_id");
  const angles = (["pain", "gain", "demo"] as Angle[]).filter((a) => fd.get(`angle_${a}`) === "on");
  if (angles.length === 0) throw new Error("Choisis au moins un angle.");

  const { data: product } = await supabase.from("products").select("id, title, type, price_xof, brief").eq("id", productId).single();
  if (!product) throw new Error("Produit introuvable.");
  const [{ data: files }, { data: lessons }] = await Promise.all([
    supabase.from("product_files").select("filename").eq("product_id", productId).eq("is_bump", false),
    supabase.from("lessons").select("title").eq("product_id", productId).order("position"),
  ]);
  const brief: ProductBrief = {
    ...(product.brief as { audience: string; problem: string; result: string; bonus: string | null }),
    title: product.title,
    type: product.type,
    priceXof: product.price_xof,
    outline: [...(lessons ?? []).map((l) => l.title), ...(files ?? []).map((f) => f.filename)].slice(0, 30),
  };

  let pages: SalesPageContent[];
  try {
    pages = await Promise.all(angles.map((a) => generateSalesPage(brief, a)));
  } catch (e) {
    if (e instanceof GenerationError) throw new Error(e.message);
    throw e;
  }

  // Les nouvelles variantes remplacent les anciennes en test ; les anciennes sont mises en pause, pas supprimées.
  await supabase.from("page_variants").update({ status: "paused", weight: 0 }).eq("product_id", productId).in("status", ["active", "winner"]);
  const { data: existing } = await supabase.from("page_variants").select("label").eq("product_id", productId);
  const used = new Set((existing ?? []).map((v) => v.label));
  const weights = evenWeights(angles.length);
  const rows = angles.map((angle, i) => {
    let label = String.fromCharCode(65 + i);
    for (let c = 65; used.has(label) && c < 91; c++) label = String.fromCharCode(c);
    used.add(label);
    return { product_id: productId, label, angle, content: pages[i], status: angles.length === 1 ? "winner" : "active", weight: weights[i] };
  });
  await supabase.from("page_variants").insert(rows);
  revalidatePath(productPath(productId));
}

export async function updateVariant(fd: FormData) {
  const { supabase } = await requireUser();
  const id = str(fd, "id");
  const productId = str(fd, "product_id");
  const lines = (k: string) => str(fd, k).split("\n").map((s) => s.trim()).filter(Boolean);
  const faq = lines("faq").map((line) => {
    const [q, ...a] = line.split("::");
    return { q: q.trim(), a: a.join("::").trim() };
  }).filter((f) => f.q && f.a);
  const content: SalesPageContent = {
    headline: requireText(fd.get("headline"), "Titre", 140),
    subheadline: str(fd, "subheadline"),
    problem: lines("problem"),
    promise: str(fd, "promise"),
    benefits: lines("benefits"),
    contents: lines("contents"),
    bonus: str(fd, "bonus") || null,
    guarantee: str(fd, "guarantee"),
    faq,
    cta: requireText(fd.get("cta"), "Bouton", 80),
  };
  const issues = auditContent(content);
  if (issues.length) throw new Error(`À corriger avant d'enregistrer : ${issues.join(", ")}. N'affiche que des faits vérifiables.`);
  await supabase.from("page_variants").update({ content }).eq("id", id);
  revalidatePath(productPath(productId));
}

export async function setVariantStatus(fd: FormData) {
  const { supabase } = await requireUser();
  const id = str(fd, "id");
  const productId = str(fd, "product_id");
  const status = str(fd, "status");
  if (status === "winner") {
    await supabase.from("page_variants").update({ status: "paused", weight: 0 }).eq("product_id", productId).neq("id", id);
    await supabase.from("page_variants").update({ status: "winner", weight: 100 }).eq("id", id);
  } else if (status === "active" || status === "paused") {
    await supabase.from("page_variants").update({ status, weight: status === "active" ? 50 : 0 }).eq("id", id);
  }
  revalidatePath(productPath(productId));
}

// Propositions --------------------------------------------------------------------------------------

export async function answerProposal(fd: FormData) {
  const { user } = await requireUser();
  const decision = str(fd, "decision") === "yes" ? "yes" : "no";
  await decideProposal(str(fd, "id"), user.id, decision);
  revalidatePath("/tableau-de-bord");
}

// Réglages -----------------------------------------------------------------------------------------

export async function saveSettings(fd: FormData) {
  const { supabase, user } = await requireUser();
  await supabase
    .from("profiles")
    .update({ display_name: str(fd, "display_name") || null, whatsapp: str(fd, "whatsapp") || null })
    .eq("id", user.id);
  revalidatePath("/tableau-de-bord/reglages");
}

/** Le créateur donne son nom, son opérateur et son numéro : Maketia s'occupe du reste. */
export async function connectPayoutAction(fd: FormData) {
  const { user } = await requireUser();
  const name = requireText(fd.get("payout_name"), "Nom du titulaire", 120);
  const operator = str(fd, "payout_operator");
  if (!["wave", "orange", "mtn", "moov"].includes(operator)) throw new Error("Choisis ton opérateur.");
  const phone = normalizePhone(str(fd, "payout_phone"));
  if (!phone) throw new Error("Numéro Mobile Money invalide.");
  const result = await connectPayout(user.id, { name, operator: operator as "wave" | "orange" | "mtn" | "moov", phone });
  revalidatePath("/tableau-de-bord/reglages");
  revalidatePath("/tableau-de-bord");
  redirect(`/tableau-de-bord/reglages?versement=${result.ok ? "ok" : "erreur"}`);
}

/** La clé secrète Paystack du créateur est chiffrée avant d'être stockée ; elle n'est jamais renvoyée au navigateur. */
export async function savePaystackKey(fd: FormData) {
  const { user } = await requireUser();
  const key = str(fd, "paystack_secret");
  if (!/^sk_(test|live)_[A-Za-z0-9]{20,}$/.test(key)) throw new Error("Clé Paystack invalide : elle commence par sk_test_ ou sk_live_.");
  const res = await fetch("https://api.paystack.co/transaction?perPage=1", { headers: { Authorization: `Bearer ${key}` }, cache: "no-store" });
  if (!res.ok) throw new Error("Paystack refuse cette clé. Vérifie-la dans ton tableau de bord Paystack.");
  const boxed = await encryptSecret(key, env("ENCRYPTION_KEY"));
  await adminClient().from("profiles").update({ paystack_secret_enc: boxed, payment_mode: "own_account" }).eq("id", user.id);
  revalidatePath("/tableau-de-bord/reglages");
}
