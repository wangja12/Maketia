"use server";
import { revalidatePath } from "next/cache";
import { q } from "@/lib/db/index.ts";
import { requirePlatformOwner } from "./owner.ts";
import { quarantineFile } from "@/lib/services/file-scan.ts";

export async function blockFile(fd: FormData) {
  await requirePlatformOwner();
  await quarantineFile(String(fd.get("id") ?? ""), "retiré par Maketia après vérification");
  revalidatePath("/tableau-de-bord/securite");
}

/** Lève une quarantaine : le fichier repasse à l'antivirus avant d'être de nouveau téléchargeable. */
export async function releaseFile(fd: FormData) {
  await requirePlatformOwner();
  await q`update product_files set scan_status = 'pending', scan_detail = 'quarantaine levée par Maketia', scanned_at = null, scan_attempt_at = null
    where id = ${String(fd.get("id") ?? "")} and scan_status = 'blocked'`;
  revalidatePath("/tableau-de-bord/securite");
}
