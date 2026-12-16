"use server";
import { inspectStoredFile, refusalMessage } from "@/lib/services/file-scan.ts";
import { cleanDisplayName, fileKind, isApp, refusedName, sampleAllowed } from "@/lib/core/file-kinds.ts";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { removeStored } from "@/lib/storage.ts";
import { currentUser, revokeAllSessions, setPassword } from "@/lib/auth/index.ts";
import { logSecurity } from "@/lib/services/security-log.ts";
import { one, q } from "@/lib/db/index.ts";
import { parsePriceXof, requireText, normalizePhone } from "@/lib/core/validation.ts";
import { slugify, uniqueSlug } from "@/lib/core/slug.ts";
import { ANGLE_LIST, auditContent, type SalesPageContent } from "@/lib/core/salespage.ts";
import { encryptSecret } from "@/lib/core/cryptobox.ts";
import { GenerationError } from "@/lib/services/ai.ts";
import { writePages, DEFAULT_ANGLES } from "@/lib/services/pages-gen.ts";
import { addSubtitles, removeSubtitles } from "@/lib/services/subtitles.ts";
import { decideProposal } from "@/lib/services/proposals.ts";
import { connectPayout } from "@/lib/services/payout-setup.ts";
import { env } from "@/lib/env.ts";

// Sans sécurité par ligne dans la base, chaque action vérifie elle-même que le produit appartient à la personne connectée.

async function requireUser() {
  const user = await currentUser();
  if (!user) return redirect("/connexion");
  return user;
}

async function requireOwnProduct(productId: string) {
  const user = await requireUser();
  const product = await one<{ id: string }>`select id from products where id = ${productId} and creator_id = ${user.id}`;
  if (!product) throw new Error("Produit introuvable.");
  return user;
}

function str(fd: FormData, k: string): string {
  return String(fd.get(k) ?? "").trim();
}

function productPath(id: string) {
  return `/tableau-de-bord/produits/${id}`;
}

// Produits -----------------------------------------------------------------------------------

export async function createProduct(fd: FormData) {
  const user = await requireUser();
  const type = str(fd, "type") === "course" ? "course" : "file";
  const title = requireText(fd.get("title"), "Titre", 120);
  const price = parsePriceXof(fd.get("price"));
  const brief = {
    audience: requireText(fd.get("audience"), "Pour qui", 500),
    problem: requireText(fd.get("problem"), "Problème", 800),
    result: requireText(fd.get("result"), "Résultat", 800),
    bonus: str(fd, "bonus") || null,
    // Application ou logiciel : appareils cochés et fonctions décrites par le créateur.
    platforms: fd.getAll("platforms").map(String).filter((p) => p === "android" || p === "windows" || p === "mac"),
    appNotes: str(fd, "app_notes").slice(0, 800) || null,
  };
  const slug = uniqueSlug(title, crypto.randomUUID().slice(0, 4));
  const row = await one<{ id: string }>`
    insert into products (creator_id, type, title, price_xof, slug, brief)
    values (${user.id}, ${type}, ${title}, ${price}, ${slug}, ${JSON.stringify(brief)}::jsonb)
    returning id`;
  if (!row) throw new Error("Impossible de créer le produit.");
  if (type === "course") {
    await q`insert into course_modules (product_id, title, position) values (${row.id}, 'Module 1', 0)`;
  }
  // Trois pages écrites tout de suite (problème, transformation, démonstration), en test à parts égales.
  let pagesOk = true;
  try {
    await writePages(row.id, DEFAULT_ANGLES);
  } catch (e) {
    console.error("[produit] pages automatiques", e);
    pagesOk = false;
  }
  redirect(`${productPath(row.id)}${pagesOk ? "?pages=ok" : "?pages=erreur"}`);
}

export async function updateProduct(fd: FormData) {
  const id = str(fd, "id");
  await requireOwnProduct(id);
  const bumpPrice = str(fd, "bump_price");
  const title = requireText(fd.get("title"), "Titre", 120);
  const price = parsePriceXof(fd.get("price"));
  // On garde ce que ce formulaire ne montre pas (appareils et fonctions d'une application).
  const prev = await one<{ brief: Record<string, unknown> }>`select brief from products where id = ${id}`;
  const brief = {
    ...(prev?.brief ?? {}),
    audience: requireText(fd.get("audience"), "Pour qui", 500),
    problem: requireText(fd.get("problem"), "Problème", 800),
    result: requireText(fd.get("result"), "Résultat", 800),
    bonus: str(fd, "bonus") || null,
  };
  const coaching = str(fd, "coaching_offer_url") || null;
  if (coaching && !/^https:\/\//.test(coaching)) throw new Error("Le lien de coaching doit commencer par https://");
  const ttl = Math.min(720, Math.max(1, Number(str(fd, "download_ttl_hours")) || 24));
  const max = Math.min(100, Math.max(1, Number(str(fd, "download_max")) || 5));
  await q`
    update products set
      title = ${title},
      price_xof = ${price},
      brief = ${JSON.stringify(brief)}::jsonb,
      bump_title = ${str(fd, "bump_title") || null},
      bump_description = ${str(fd, "bump_description") || null},
      bump_price_xof = ${bumpPrice ? parsePriceXof(bumpPrice) : null},
      coaching_offer_url = ${coaching},
      autopilot = ${fd.get("autopilot") === "on"},
      pdf_watermark = ${fd.get("pdf_watermark") === "on"},
      download_ttl_hours = ${ttl},
      download_max = ${max},
      updated_at = now()
    where id = ${id}`;
  revalidatePath(productPath(id));
}

export async function setProductStatus(fd: FormData) {
  const id = str(fd, "id");
  await requireOwnProduct(id);
  const status = str(fd, "status");
  if (!["draft", "published", "archived"].includes(status)) throw new Error("Statut inconnu.");
  if (status === "published") {
    const live = await one<{ n: number }>`
      select count(*)::int as n from page_variants where product_id = ${id} and status in ('active', 'winner')`;
    if (!live?.n) throw new Error("Génère au moins une page de vente avant de publier.");
  }
  await q`update products set status = ${status}, updated_at = now() where id = ${id}`;
  revalidatePath(productPath(id));
}

// Fichiers et formation -------------------------------------------------------------------------

/** Enregistre un fichier déjà envoyé dans le stockage privé par le navigateur du créateur. */
export async function registerFile(input: { productId: string; storagePath: string; filename: string; size: number; isBump: boolean; certified?: boolean }) {
  const user = await requireOwnProduct(input.productId);
  if (!input.storagePath.startsWith(`produits/${user.id}/${input.productId}/`)) throw new Error("Chemin de fichier invalide.");
  const filename = cleanDisplayName(input.filename);
  const refuse = async (error: string) => {
    await removeStored(input.storagePath).catch(() => {});
    return { status: null, error };
  };
  const badName = refusedName(filename);
  if (badName) return refuse(badName);
  const app = isApp(fileKind(filename));
  if (app && !input.certified) return refuse("Coche la case qui certifie que ce logiciel est le tien et qu'il ne contient rien de dangereux.");
  const check = await inspectStoredFile(input.storagePath, filename);
  const refusal = refusalMessage(check);
  if (refusal) return refuse(refusal);
  await q`
    insert into product_files (product_id, storage_path, filename, size_bytes, is_bump, sha256, scan_status, scan_detail, scanned_at, certified_at)
    values (${input.productId}, ${input.storagePath}, ${filename}, ${input.size}, ${input.isBump}, ${check.sha256}, ${check.status},
      ${check.detail}, ${check.scanned ? new Date() : null}, ${app ? new Date() : null})`;
  revalidatePath(productPath(input.productId));
  return { status: check.status, error: null };
}

export async function deleteFile(fd: FormData) {
  const user = await requireUser();
  const file = await one<{ id: string; product_id: string; storage_path: string }>`
    select f.id, f.product_id, f.storage_path from product_files f
    join products p on p.id = f.product_id
    where f.id = ${str(fd, "id")} and p.creator_id = ${user.id}`;
  if (!file) return;
  try {
    await removeStored(file.storage_path);
  } catch (e) {
    console.error("[fichier] suppression du stockage", e);
  }
  await q`delete from product_files where id = ${file.id}`;
  revalidatePath(productPath(file.product_id));
}

export async function addModule(fd: FormData) {
  const productId = str(fd, "product_id");
  await requireOwnProduct(productId);
  const title = requireText(fd.get("title"), "Titre du module", 120);
  await q`
    insert into course_modules (product_id, title, position)
    values (${productId}, ${title}, (select count(*)::int from course_modules where product_id = ${productId}))`;
  revalidatePath(productPath(productId));
}

/** Pack : les produits du créateur auxquels ce produit donne aussi accès. */
export async function setBundleItems(fd: FormData) {
  const productId = str(fd, "product_id");
  const user = await requireOwnProduct(productId);
  const wanted = fd.getAll("items").map(String).filter((v) => /^[0-9a-f-]{36}$/i.test(v) && v !== productId).slice(0, 30);
  const own = wanted.length
    ? await q<{ id: string }>`select id from products where creator_id = ${user.id} and id::text = any(${wanted}::text[])`
    : [];
  await q`delete from bundle_items where bundle_id = ${productId}`;
  let i = 0;
  for (const p of own) {
    await q`insert into bundle_items (bundle_id, item_id, position) values (${productId}, ${p.id}, ${i++}) on conflict do nothing`;
  }
  revalidatePath(productPath(productId));
}

/** Accès progressif : le module s'ouvre N jours après l'achat (0 = tout de suite). */
export async function setModuleUnlock(fd: FormData) {
  const productId = str(fd, "product_id");
  await requireOwnProduct(productId);
  const days = Number(str(fd, "days") || "0");
  if (!Number.isInteger(days) || days < 0 || days > 365) throw new Error("Entre 0 et 365 jours.");
  await q`update course_modules set unlock_after_days = ${days} where id = ${str(fd, "module_id")} and product_id = ${productId}`;
  revalidatePath(productPath(productId));
}

export async function addLesson(fd: FormData) {
  const productId = str(fd, "product_id");
  await requireOwnProduct(productId);
  const moduleId = str(fd, "module_id");
  const mod = await one`select id from course_modules where id = ${moduleId} and product_id = ${productId}`;
  if (!mod) throw new Error("Module introuvable.");
  const title = requireText(fd.get("title"), "Titre de la leçon", 160);
  await q`
    insert into lessons (product_id, module_id, title, summary, position)
    values (${productId}, ${moduleId}, ${title}, ${str(fd, "summary") || null},
            (select count(*)::int from lessons where module_id = ${moduleId}))`;
  revalidatePath(productPath(productId));
}

// Pages de vente ----------------------------------------------------------------------------------

export async function generateVariants(fd: FormData): Promise<void> {
  const productId = str(fd, "product_id");
  await requireOwnProduct(productId);
  const angles = ANGLE_LIST.filter((a) => fd.get(`angle_${a}`) === "on");
  if (angles.length === 0) throw new Error("Choisis au moins un angle.");
  if (angles.length > 6) throw new Error("Six pages au maximum.");
  try {
    await writePages(productId, angles);
  } catch (e) {
    if (e instanceof GenerationError) throw new Error(e.message);
    throw e;
  }
  revalidatePath(productPath(productId));
}

export async function updateVariant(fd: FormData) {
  const id = str(fd, "id");
  const productId = str(fd, "product_id");
  await requireOwnProduct(productId);
  const lines = (k: string) => str(fd, k).split("\n").map((s) => s.trim()).filter(Boolean);
  const faq = lines("faq").map((line) => {
    const [question, ...a] = line.split("::");
    return { q: question.trim(), a: a.join("::").trim() };
  }).filter((f) => f.q && f.a);
  const old = await one<{ content: SalesPageContent }>`select content from page_variants where id = ${id} and product_id = ${productId}`;
  const content: SalesPageContent = {
    ...(old?.content ?? {}),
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
  await q`update page_variants set content = ${JSON.stringify(content)}::jsonb where id = ${id} and product_id = ${productId}`;
  revalidatePath(productPath(productId));
}

export async function setVariantStatus(fd: FormData) {
  const id = str(fd, "id");
  const productId = str(fd, "product_id");
  await requireOwnProduct(productId);
  const status = str(fd, "status");
  if (status === "winner") {
    await q`update page_variants set status = 'paused', weight = 0 where product_id = ${productId} and id <> ${id}`;
    await q`update page_variants set status = 'winner', weight = 100 where id = ${id} and product_id = ${productId}`;
  } else if (status === "active" || status === "paused") {
    if (status === "active") {
      // Six pages en test au maximum par produit.
      const live = await one<{ n: number }>`
        select count(*)::int as n from page_variants where product_id = ${productId} and status in ('active', 'winner') and id <> ${id}`;
      if ((live?.n ?? 0) >= 6) throw new Error("Six pages en test au maximum : mets-en une en pause d'abord.");
    }
    await q`update page_variants set status = ${status}, weight = ${status === "active" ? 50 : 0} where id = ${id} and product_id = ${productId}`;
  }
  revalidatePath(productPath(productId));
}

// Propositions --------------------------------------------------------------------------------------

export async function answerProposal(fd: FormData) {
  const user = await requireUser();
  const decision = str(fd, "decision") === "yes" ? "yes" : "no";
  await decideProposal(str(fd, "id"), user.id, decision);
  revalidatePath("/tableau-de-bord");
}

// Réglages -----------------------------------------------------------------------------------------

export async function saveSettings(fd: FormData) {
  const user = await requireUser();
  const rawSlug = str(fd, "shop_slug");
  const shopSlug = rawSlug ? slugify(rawSlug).slice(0, 40) : null;
  if (rawSlug && (!shopSlug || shopSlug.length < 3)) throw new Error("L'adresse de ta boutique fait au moins 3 lettres ou chiffres.");
  const reserved = ["admin", "maketia", "aide", "support", "boutique", "api", "connexion"];
  if (shopSlug && reserved.includes(shopSlug)) throw new Error("Cette adresse est réservée, choisis-en une autre.");
  if (shopSlug) {
    const taken = await one<{ id: string }>`select id from profiles where shop_slug = ${shopSlug} and id <> ${user.id}`;
    if (taken) throw new Error("Cette adresse de boutique est déjà prise.");
  }
  await q`
    update profiles set display_name = ${str(fd, "display_name") || null}, whatsapp = ${str(fd, "whatsapp") || null},
      whatsapp_alerts = ${fd.get("whatsapp_alerts") === "on"},
      shop_slug = ${shopSlug}, shop_intro = ${str(fd, "shop_intro").slice(0, 600) || null}
    where id = ${user.id}`;
  revalidatePath("/tableau-de-bord/reglages");
  if (shopSlug) revalidatePath(`/boutique/${shopSlug}`);
}

/** Le créateur donne son nom, son opérateur et son numéro : Maketia s'occupe du reste. */
export async function connectPayoutAction(fd: FormData) {
  const user = await requireUser();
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
  const user = await requireUser();
  const key = str(fd, "paystack_secret");
  if (!/^sk_(test|live)_[A-Za-z0-9]{20,}$/.test(key)) throw new Error("Clé Paystack invalide : elle commence par sk_test_ ou sk_live_.");
  const res = await fetch("https://api.paystack.co/transaction?perPage=1", { headers: { Authorization: `Bearer ${key}` }, cache: "no-store" });
  if (!res.ok) throw new Error("Paystack refuse cette clé. Vérifie-la dans ton tableau de bord Paystack.");
  const boxed = await encryptSecret(key, env("ENCRYPTION_KEY"));
  await q`update profiles set paystack_secret_enc = ${boxed}, payment_mode = 'own_account' where id = ${user.id}`;
  revalidatePath("/tableau-de-bord/reglages");
}

// Sous-titres des leçons ------------------------------------------------------------------------------

export async function uploadSubtitles(fd: FormData) {
  const user = await requireUser();
  const productId = str(fd, "product_id");
  const file = fd.get("fichier");
  if (!(file instanceof File) || file.size === 0) throw new Error("Choisis un fichier .srt ou .vtt.");
  await addSubtitles({ creatorId: user.id, lessonId: str(fd, "lesson_id"), languageCode: str(fd, "langue"), raw: await file.text(), bytes: file.size });
  revalidatePath(productPath(productId));
}

export async function deleteSubtitles(fd: FormData) {
  const user = await requireUser();
  await removeSubtitles(user.id, str(fd, "lesson_id"), str(fd, "langue"));
  revalidatePath(productPath(str(fd, "product_id")));
}

/* ---------- Extrait gratuit ---------- */

/** Enregistre l'extrait gratuit envoyé par le navigateur (un seul par produit ; l'ancien est supprimé). */
export async function setSample(input: { productId: string; storagePath: string; filename: string; size: number }) {
  const user = await requireOwnProduct(input.productId);
  if (!input.storagePath.startsWith(`produits/${user.id}/${input.productId}/extrait/`)) throw new Error("Chemin de fichier invalide.");
  if (!sampleAllowed(input.filename)) {
    await removeStored(input.storagePath).catch(() => {});
    return { error: "L'extrait gratuit doit être un document, une image, un son ou une vidéo : jamais un logiciel ni une archive, car tout le monde peut le télécharger." };
  }
  const check = await inspectStoredFile(input.storagePath, input.filename);
  if (check.status === "blocked" || check.status === "mismatch") {
    await removeStored(input.storagePath).catch(() => {});
    return { error: refusalMessage(check) };
  }
  const old = await one<{ sample_path: string | null }>`select sample_path from products where id = ${input.productId}`;
  await q`
    update products set sample_path = ${input.storagePath}, sample_filename = ${input.filename.slice(0, 200)},
      sample_size = ${input.size}, updated_at = now()
    where id = ${input.productId} and creator_id = ${user.id}`;
  if (old?.sample_path && old.sample_path !== input.storagePath) {
    try {
      await removeStored(old.sample_path);
    } catch (e) {
      console.error("[extrait] suppression de l'ancien fichier", e);
    }
  }
  revalidatePath(productPath(input.productId));
  return { error: null };
}

export async function removeSample(fd: FormData) {
  const productId = str(fd, "product_id");
  const user = await requireOwnProduct(productId);
  const row = await one<{ sample_path: string | null }>`select sample_path from products where id = ${productId} and creator_id = ${user.id}`;
  await q`update products set sample_path = null, sample_filename = null, sample_size = null, updated_at = now() where id = ${productId} and creator_id = ${user.id}`;
  if (row?.sample_path) {
    try {
      await removeStored(row.sample_path);
    } catch (e) {
      console.error("[extrait] suppression du stockage", e);
    }
  }
  revalidatePath(productPath(productId));
}

/* ---------- Avis d'acheteurs ---------- */

/** Le créateur peut masquer un avis ou le remettre ; il ne peut ni l'écrire ni le modifier. */
export async function setReviewStatus(fd: FormData) {
  const productId = str(fd, "product_id");
  const user = await requireOwnProduct(productId);
  const status = str(fd, "status") === "hidden" ? "hidden" : "published";
  await q`
    update reviews r set status = ${status}, updated_at = now()
    from products p
    where r.id = ${str(fd, "id")} and r.product_id = p.id and p.id = ${productId} and p.creator_id = ${user.id}`;
  revalidatePath(productPath(productId));
}

// Mot de passe ----------------------------------------------------------------------------------------------

export async function savePasswordAction(fd: FormData) {
  const user = await requireUser();
  const pw = String(fd.get("password") ?? "");
  if (pw !== String(fd.get("password2") ?? "")) throw new Error("Les deux mots de passe ne sont pas identiques.");
  const problem = await setPassword(user.id, pw);
  if (problem) throw new Error(problem);
  redirect("/tableau-de-bord/reglages?mdp=ok#mot-de-passe");
}

/** Assistant IA de la page et tuteur IA de la formation : activés ou non par le créateur. */
export async function setAiHelpers(fd: FormData) {
  const id = str(fd, "id");
  await requireOwnProduct(id);
  const seller = fd.get("ai_seller") === "on";
  const tutor = fd.get("tutor") === "on";
  await q`update products set ai_seller = ${seller}, tutor = ${tutor} and type = 'course', updated_at = now() where id = ${id}`;
  revalidatePath(productPath(id));
}

/** Déconnecte le compte de tous les appareils (y compris celui-ci). */
export async function logoutEverywhere(): Promise<void> {
  const user = await currentUser();
  if (!user) return redirect("/connexion");
  await revokeAllSessions(user.id);
  await logSecurity("deconnexion_partout", {}, user.id).catch(() => {});
  redirect("/connexion");
}
