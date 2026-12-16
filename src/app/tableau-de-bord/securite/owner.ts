import { logSecurity } from "@/lib/services/security-log.ts";
import "server-only";
import { notFound } from "next/navigation";
import { currentUser } from "@/lib/auth/index.ts";
import { one } from "@/lib/db/index.ts";

/** Seul le propriétaire de la plateforme décide des quarantaines. */
export async function requirePlatformOwner() {
  const user = await currentUser();
  const row = user ? await one<{ is_platform_owner: boolean }>`select is_platform_owner from profiles where id = ${user.id}` : null;
  if (!row?.is_platform_owner) {
    await logSecurity("acces_refuse", { page: "securite" }, user?.id ?? null).catch(() => {});
    notFound();
  }
  return user!;
}

