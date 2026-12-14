import "server-only";
import { createHash } from "node:crypto";
import { clamPing, clamScan, eicarSample } from "../core/clamd.ts";
import { fileKind, isApp, isArchive, matchesSignature, type ScanStatus } from "../core/file-kinds.ts";
import { one, q } from "../db/index.ts";
import { envOptional, siteUrl } from "../env.ts";
import { openStoredStream, readStoredBytes, readStoredHead } from "../storage.ts";
import { sendMail } from "./email.ts";

/** Sans antivirus (sur Vercel), on calcule l'empreinte d'un logiciel jusqu'à cette taille. */
const HASH_MAX_BYTES = 200 * 1024 * 1024;

export interface Inspection {
  sha256: string | null;
  /** null : document non analysé faute d'antivirus (il reste téléchargeable). */
  status: ScanStatus | null;
  detail: string | null;
  scanned: boolean;
}

/** L'antivirus ClamAV tourne-t-il à côté du site (sur notre serveur) ? */
export function antivirusConfigured(): boolean {
  return !!envOptional("CLAMD_HOST");
}

/**
 * Vérifie un fichier envoyé par un créateur, sans jamais l'exécuter :
 * 1. logiciel ou archive : le début du fichier doit correspondre à l'extension (un .exe renommé en .apk est refusé) ;
 * 2. analyse antivirus ClamAV en flux, avec calcul de l'empreinte SHA-256 au passage ;
 * 3. l'empreinte est cherchée dans la base de virus connus d'abuse.ch (MalwareBazaar), si la clé est réglée.
 * Un logiciel ou une archive reste « pending » (non téléchargeable) tant que l'antivirus ne l'a pas déclaré sain.
 */
export async function inspectStoredFile(storagePath: string, filename: string, timeoutMs = 55_000): Promise<Inspection> {
  const kind = fileKind(filename);
  const gated = isApp(kind) || isArchive(kind);
  try {
    if (gated) {
      const head = await readStoredHead(storagePath, 64);
      if (matchesSignature(filename, head) === false) return { sha256: null, status: "mismatch", detail: "contenu différent de l'extension", scanned: false };
    }
    let sha256: string | null = null;
    let status: ScanStatus | null;
    let detail: string | null = null;
    let scanned = false;
    if (antivirusConfigured()) {
      const hash = createHash("sha256");
      const res = await clamScan(await openStoredStream(storagePath), {
        ...clamdOpts(),
        timeoutMs,
        onChunk: (c) => hash.update(c),
      });
      if (res.verdict === "clean") {
        sha256 = hash.digest("hex");
        status = "ok";
        scanned = true;
      } else if (res.verdict === "infected") {
        status = "blocked";
        detail = res.signature;
        scanned = true;
      } else {
        status = "pending";
        detail = res.detail;
      }
    } else if (gated) {
      const bytes = await readStoredBytes(storagePath, HASH_MAX_BYTES);
      if (bytes) sha256 = createHash("sha256").update(bytes).digest("hex");
      status = "pending";
    } else {
      status = null;
    }
    if (sha256 && (await knownMalware(sha256))) return { sha256, status: "blocked", detail: "virus connu (MalwareBazaar)", scanned: true };
    return { sha256, status, detail, scanned };
  } catch (e) {
    console.error("[analyse fichier]", e);
    return { sha256: null, status: gated || antivirusConfigured() ? "pending" : null, detail: "lecture impossible", scanned: false };
  }
}

function clamdOpts() {
  return { host: envOptional("CLAMD_HOST")!, port: Number(envOptional("CLAMD_PORT") || 3310) };
}

/** État de l'antivirus pour /api/sante : null s'il n'est pas branché. */
export async function antivirusAlive(): Promise<boolean | null> {
  if (!antivirusConfigured()) return null;
  return clamPing({ ...clamdOpts(), timeoutMs: 3000 });
}

/** Test de mise en ligne : l'antivirus doit reconnaître le fichier de test EICAR. */
export async function antivirusSelfTest(): Promise<{ eicar_bloque: boolean; detail: string }> {
  if (!antivirusConfigured()) return { eicar_bloque: false, detail: "antivirus absent" };
  async function* one() {
    yield eicarSample();
  }
  const r = await clamScan(one(), { ...clamdOpts(), timeoutMs: 15_000 });
  return { eicar_bloque: r.verdict === "infected", detail: r.verdict === "infected" ? r.signature : r.verdict === "error" ? r.detail : "non détecté" };
}

/** Message montré au créateur quand son fichier est refusé à l'envoi, ou null s'il est accepté. */
export function refusalMessage(i: Inspection): string | null {
  if (i.status === "mismatch") return "Fichier refusé : son contenu ne correspond pas à son extension. Envoie le vrai fichier.";
  if (i.status === "blocked") {
    return /encrypted/i.test(i.detail ?? "")
      ? "Fichier refusé : l'archive est protégée par un mot de passe, l'antivirus ne peut pas voir dedans. Envoie-la sans mot de passe."
      : "Fichier refusé : l'antivirus y a trouvé un programme dangereux.";
  }
  return null;
}

async function knownMalware(sha256: string): Promise<boolean> {
  const key = envOptional("MALWAREBAZAAR_AUTH_KEY");
  if (!key) return false;
  try {
    const res = await fetch("https://mb-api.abuse.ch/api/v1/", {
      method: "POST",
      headers: { "Auth-Key": key, "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ query: "get_info", hash: sha256 }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { query_status?: string };
    return data.query_status === "ok";
  } catch {
    return false;
  }
}

/**
 * Tâche planifiée : analyse les fichiers en attente, puis réanalyse chaque semaine les fichiers déjà vendus,
 * car l'antivirus apprend chaque jour de nouveaux virus. Un fichier devenu suspect est mis en quarantaine :
 * plus personne ne peut le télécharger, son produit est retiré de la vente, et le créateur est prévenu.
 */
export async function rescanFiles(budgetMs = 240_000): Promise<{ analysed: number; blocked: number; skipped?: string }> {
  if (!antivirusConfigured()) return { analysed: 0, blocked: 0, skipped: "antivirus absent" };
  const start = Date.now();
  let analysed = 0;
  let blocked = 0;
  while (Date.now() - start < budgetMs) {
    const f = await one<{ id: string; storage_path: string; filename: string; scan_status: string | null; product_id: string; title: string; status: string; email: string }>`
      select f.id, f.storage_path, f.filename, f.scan_status, p.id as product_id, p.title, p.status, u.email
      from product_files f join products p on p.id = f.product_id join profiles u on u.id = p.creator_id
      where coalesce(f.scan_status, '') not in ('blocked', 'mismatch')
        and (f.scanned_at is null or f.scanned_at < now() - interval '7 days')
        and (f.scan_attempt_at is null or f.scan_attempt_at < now() - interval '10 minutes')
      order by (f.scan_status = 'pending') desc nulls last, f.scanned_at nulls first, f.created_at
      limit 1`;
    if (!f) break;
    await q`update product_files set scan_attempt_at = now() where id = ${f.id}`;
    const r = await inspectStoredFile(f.storage_path, f.filename, 15 * 60_000);
    analysed++;
    if (!r.scanned) {
      await q`update product_files set scan_detail = ${r.detail} where id = ${f.id}`;
      continue;
    }
    await q`
      update product_files set scan_status = ${r.status}, scan_detail = ${r.detail}, scanned_at = now(),
        sha256 = coalesce(${r.sha256}, sha256)
      where id = ${f.id}`;
    if (r.status === "blocked") {
      blocked++;
      await quarantine(f, r.detail);
    }
  }
  return { analysed, blocked };
}

/** Met un fichier en quarantaine à la main (signalements, décision du propriétaire de la plateforme). */
export async function quarantineFile(fileId: string, detail: string): Promise<boolean> {
  const f = await one<{ id: string; filename: string; product_id: string; title: string; status: string; email: string; scan_status: string | null }>`
    select f.id, f.filename, f.scan_status, p.id as product_id, p.title, p.status, u.email
    from product_files f join products p on p.id = f.product_id join profiles u on u.id = p.creator_id
    where f.id = ${fileId}`;
  if (!f || f.scan_status === "blocked") return false;
  await q`update product_files set scan_status = 'blocked', scan_detail = ${detail} where id = ${f.id}`;
  await quarantine(f, detail);
  return true;
}

async function quarantine(f: { product_id: string; title: string; status: string; filename: string; email: string }, detail: string | null) {
  if (f.status === "published") await q`update products set status = 'draft', updated_at = now() where id = ${f.product_id}`;
  const text = [
    `L'antivirus de Maketia a trouvé un programme dangereux dans « ${f.filename} », un fichier de ton produit « ${f.title} ».`,
    `Par sécurité, ce fichier n'est plus téléchargeable et le produit a été retiré de la vente.`,
    `Supprime ce fichier, analyse ton ordinateur, puis envoie une version propre et remets le produit en vente : ${siteUrl()}/tableau-de-bord/produits/${f.product_id}`,
    `Détail technique : ${detail ?? "non précisé"}.`,
  ].join("\n\n");
  await sendMail({ to: f.email, subject: `Fichier mis en quarantaine : ${f.title}`, text }).catch((e) => console.error("[quarantaine] e-mail", e));
  const owner = envOptional("OWNER_EMAIL");
  if (owner) await sendMail({ to: owner, subject: `[Maketia] Quarantaine : ${f.filename}`, text: `${text}\n\nCréateur : ${f.email}` }).catch(() => {});
}
