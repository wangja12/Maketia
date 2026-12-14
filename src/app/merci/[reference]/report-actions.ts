"use server";
import { headers } from "next/headers";
import { one, q } from "@/lib/db/index.ts";
import { envOptional, siteUrl } from "@/lib/env.ts";
import { sendMail } from "@/lib/services/email.ts";
import { quarantineFile } from "@/lib/services/file-scan.ts";
import { clientIp, overLimit } from "@/lib/services/ratelimit.ts";

const REASONS = { virus: "mon antivirus l'a bloqué ou l'appareil se comporte bizarrement", faux: "ce n'est pas ce qui était annoncé", installation: "il ne s'ouvre pas ou ne s'installe pas", autre: "autre chose" } as const;

/** Nombre de signalements « virus » ou « faux » d'acheteurs différents qui retirent le fichier en attendant notre décision. */
const AUTO_QUARANTINE = 3;

/** Un acheteur signale un problème sur un fichier qu'il a acheté. */
export async function reportFile(_prev: { done: boolean; error: string | null }, fd: FormData): Promise<{ done: boolean; error: string | null }> {
  const reference = String(fd.get("reference") ?? "");
  const fileId = String(fd.get("file_id") ?? "");
  const reason = String(fd.get("reason") ?? "") as keyof typeof REASONS;
  const message = String(fd.get("message") ?? "").trim().slice(0, 1000) || null;
  if (!/^MK-[A-Z0-9]{20}$/.test(reference) || !/^[0-9a-f-]{36}$/i.test(fileId) || !(reason in REASONS)) return { done: false, error: "Choisis ce qui ne va pas." };
  if (await overLimit("signalement", clientIp(await headers()), 5, 60)) return { done: false, error: "Trop de signalements d'affilée. Réessaie dans une heure." };

  const row = await one<{ order_id: string; filename: string; title: string; creator_email: string; product_id: string }>`
    select o.id as order_id, f.filename, p.title, u.email as creator_email, p.id as product_id
    from orders o
    join access_grants g on g.order_id = o.id and not g.revoked
    join product_files f on f.product_id = g.product_id
    join products p on p.id = f.product_id
    join profiles u on u.id = p.creator_id
    where o.reference = ${reference} and f.id = ${fileId}
    limit 1`;
  if (!row) return { done: false, error: "Ce fichier ne fait pas partie de cet achat." };

  const inserted = await one<{ id: string }>`
    insert into file_reports (file_id, order_id, reason, message) values (${fileId}, ${row.order_id}, ${reason}, ${message})
    on conflict (file_id, order_id) do nothing returning id`;
  if (!inserted) return { done: true, error: null };

  // Soupçon de virus : le fichier repasse à l'antivirus en priorité, avec les signatures du jour.
  if (reason === "virus") await q`update product_files set scanned_at = null where id = ${fileId} and scan_status = 'ok'`;

  const serious = await one<{ n: number }>`
    select count(*)::int as n from file_reports where file_id = ${fileId} and reason in ('virus', 'faux')`;
  if ((serious?.n ?? 0) >= AUTO_QUARANTINE) await quarantineFile(fileId, `signalé par ${serious!.n} acheteurs`);

  const text = [
    `Un acheteur signale un problème sur « ${row.filename} » (produit « ${row.title} ») : ${REASONS[reason]}.`,
    message ? `Son message : ${message}` : "",
    `Vérifie ton fichier depuis ton tableau de bord : ${siteUrl()}/tableau-de-bord/produits/${row.product_id}`,
  ].filter(Boolean).join("\n\n");
  await sendMail({ to: row.creator_email, subject: `Signalement sur ${row.title}`, text }).catch(() => {});
  const owner = envOptional("OWNER_EMAIL");
  if (owner) await sendMail({ to: owner, subject: `[Maketia] Signalement : ${row.filename}`, text: `${text}\n\nCréateur : ${row.creator_email}\nDécider : ${siteUrl()}/tableau-de-bord/securite` }).catch(() => {});
  return { done: true, error: null };
}
