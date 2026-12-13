"use server";
// Clés d'accès pour brancher l'IA du créateur (Claude, ChatGPT…) sur le serveur MCP de Maketia.

import { revalidatePath } from "next/cache";
import { currentUser } from "@/lib/auth/index.ts";
import { one, q } from "@/lib/db/index.ts";
import { newToken, tokenHash, tokenHint } from "@/lib/core/apitoken.ts";
import { siteUrl } from "@/lib/env.ts";

const MAX_KEYS = 10;

export async function createAiKey(name: string): Promise<{ ok: true; key: string; url: string } | { ok: false; error: string }> {
  const user = await currentUser();
  if (!user) return { ok: false, error: "Connecte-toi d'abord." };
  const label = name.trim().slice(0, 60) || "Mon IA";
  const n = await one<{ n: number }>`select count(*)::int as n from api_tokens where creator_id = ${user.id} and revoked_at is null`;
  if ((n?.n ?? 0) >= MAX_KEYS) return { ok: false, error: `Tu as déjà ${MAX_KEYS} clés actives : retire-en une d'abord.` };
  const key = newToken();
  await q`insert into api_tokens (creator_id, name, token_hash, hint) values (${user.id}, ${label}, ${await tokenHash(key)}, ${tokenHint(key)})`;
  revalidatePath("/tableau-de-bord/reglages");
  return { ok: true, key, url: `${siteUrl()}/api/mcp/${key}` };
}

export async function revokeAiKey(id: string): Promise<void> {
  const user = await currentUser();
  if (!user) return;
  await q`update api_tokens set revoked_at = now() where id::text = ${id} and creator_id = ${user.id} and revoked_at is null`;
  revalidatePath("/tableau-de-bord/reglages");
}
