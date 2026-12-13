"use server";
import { headers } from "next/headers";
import { requestLoginLink } from "@/lib/auth/index.ts";
import { spamReason } from "@/lib/core/antispam.ts";
import { clientIp, overLimit } from "@/lib/services/ratelimit.ts";

export async function requestLinkAction(
  email: string,
  next: string,
  signals: { honeypot?: string; elapsedMs?: number } = {},
): Promise<{ ok: boolean; message: string }> {
  try {
    if (spamReason(signals)) return { ok: false, message: "Envoi refusé. Recharge la page et réessaie." };
    if (await overLimit("login", clientIp(await headers()), 10, 60)) {
      return { ok: false, message: "Trop de demandes depuis cette connexion. Réessaie dans une heure." };
    }
    return await requestLoginLink(email, next);
  } catch (e) {
    console.error("[connexion]", e);
    return { ok: false, message: "L'e-mail n'a pas pu partir. Réessaie dans un instant." };
  }
}
