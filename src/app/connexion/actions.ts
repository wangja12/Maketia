"use server";
import { headers } from "next/headers";
import { loginWithPassword, requestLoginLink, safeNextPath, signUpWithPassword } from "@/lib/auth/index.ts";
import { spamReason } from "@/lib/core/antispam.ts";
import { clientIp, overLimit } from "@/lib/services/ratelimit.ts";

type Signals = { honeypot?: string; elapsedMs?: number };
type Result = { ok: boolean; message: string; next?: string };

async function guard(bucket: string, signals: Signals, max: number): Promise<string | null> {
  if (spamReason(signals)) return "Envoi refusé. Recharge la page et réessaie.";
  if (await overLimit(bucket, clientIp(await headers()), max, 60)) return "Trop de tentatives depuis cette connexion. Réessaie dans une heure.";
  return null;
}

export async function requestLinkAction(email: string, next: string, signals: Signals = {}): Promise<Result> {
  try {
    const stop = await guard("login", signals, 10);
    if (stop) return { ok: false, message: stop };
    return await requestLoginLink(email, next);
  } catch (e) {
    console.error("[connexion]", e);
    return { ok: false, message: "L'e-mail n'a pas pu partir. Réessaie dans un instant." };
  }
}

export async function passwordLoginAction(email: string, password: string, next: string, signals: Signals = {}): Promise<Result> {
  try {
    const stop = await guard("login-mdp", signals, 20);
    if (stop) return { ok: false, message: stop };
    // Limite par compte aussi : 10 essais par heure, même depuis des connexions différentes.
    if (await overLimit("login-mdp-compte", email.trim().toLowerCase(), 10, 60)) return { ok: false, message: "Trop de tentatives pour ce compte. Réessaie dans une heure, ou connecte-toi par lien e-mail ou avec Google." };
    const r = await loginWithPassword(email, password);
    return r.ok ? { ok: true, message: "", next: safeNextPath(next) } : { ok: false, message: r.message };
  } catch (e) {
    console.error("[connexion]", e);
    return { ok: false, message: "La connexion n'a pas abouti. Réessaie dans un instant." };
  }
}

export async function signUpAction(email: string, password: string, next: string, signals: Signals = {}): Promise<Result> {
  try {
    const stop = await guard("inscription", signals, 10);
    if (stop) return { ok: false, message: stop };
    const r = await signUpWithPassword(email, password);
    return r.ok ? { ok: true, message: "", next: safeNextPath(next) } : { ok: false, message: r.message };
  } catch (e) {
    console.error("[inscription]", e);
    return { ok: false, message: "Le compte n'a pas pu être créé. Réessaie dans un instant." };
  }
}
