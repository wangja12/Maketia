"use server";
// Photo de profil choisie par le créateur. Elle passe avant celle de son compte Google.
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { currentUser } from "@/lib/auth/index.ts";
import { one, q } from "@/lib/db/index.ts";
import { randomHex, sniffImage } from "@/lib/core/upload.ts";
import { removeStored, storeBytes } from "@/lib/storage.ts";

const MAX = 500_000;

export async function saveAvatar(fd: FormData): Promise<void> {
  const user = await currentUser();
  if (!user) return redirect("/connexion");
  const file = fd.get("photo");
  if (!(file instanceof Blob) || file.size === 0) return redirect("/tableau-de-bord/reglages?photo=vide#profil");
  if (file.size > MAX) return redirect("/tableau-de-bord/reglages?photo=lourd#profil");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const img = sniffImage(bytes);
  if (!img || !["jpg", "jpeg", "png", "webp"].includes(img.ext)) return redirect("/tableau-de-bord/reglages?photo=format#profil");
  const path = `avatars/${user.id}/${randomHex(10)}.${img.ext}`;
  await storeBytes(path, bytes, img.type);
  const old = await one<{ avatar_path: string | null }>`select avatar_path from profiles where id = ${user.id}`;
  await q`update profiles set avatar_path = ${path}, avatar_updated_at = now() where id = ${user.id}`;
  if (old?.avatar_path && old.avatar_path !== path) await removeStored(old.avatar_path).catch(() => {});
  revalidatePath("/tableau-de-bord", "layout");
  redirect("/tableau-de-bord/reglages?photo=ok#profil");
}

export async function removeAvatar(): Promise<void> {
  const user = await currentUser();
  if (!user) return redirect("/connexion");
  const old = await one<{ avatar_path: string | null }>`select avatar_path from profiles where id = ${user.id}`;
  await q`update profiles set avatar_path = null, avatar_updated_at = now() where id = ${user.id}`;
  if (old?.avatar_path) await removeStored(old.avatar_path).catch(() => {});
  revalidatePath("/tableau-de-bord", "layout");
  redirect("/tableau-de-bord/reglages?photo=retiree#profil");
}
