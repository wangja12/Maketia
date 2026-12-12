"use server";
import { requestLoginLink } from "@/lib/auth/index.ts";

export async function requestLinkAction(email: string, next: string): Promise<{ ok: boolean; message: string }> {
  try {
    return await requestLoginLink(email, next);
  } catch (e) {
    console.error("[connexion]", e);
    return { ok: false, message: "L'e-mail n'a pas pu partir. Réessaie dans un instant." };
  }
}
