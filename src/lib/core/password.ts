// Mots de passe : PBKDF2-SHA256 (WebCrypto), sel aléatoire, comparaison en temps constant.
import { fromBase64Url, safeEqual, toBase64Url, utf8 } from "./encoding.ts";

const ITERATIONS = 210_000;
export const MIN_PASSWORD = 8;

async function derive(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", utf8(password.normalize("NFC")), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, 256);
  return new Uint8Array(bits);
}

/** Règle simple : 8 caractères au moins, 200 au plus. Renvoie un message d'erreur, ou null. */
export function passwordProblem(password: string): string | null {
  if (password.length < MIN_PASSWORD) return `Le mot de passe doit faire au moins ${MIN_PASSWORD} caractères.`;
  if (password.length > 200) return "Ce mot de passe est trop long.";
  return null;
}

export async function hashPassword(password: string, iterations = ITERATIONS): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derive(password, salt, iterations);
  return `pbkdf2$${iterations}$${toBase64Url(salt)}$${toBase64Url(hash)}`;
}

export async function verifyPassword(password: string, stored: string | null | undefined): Promise<boolean> {
  if (!stored) return false;
  const [kind, iter, salt, hash] = stored.split("$");
  const n = Number(iter);
  if (kind !== "pbkdf2" || !Number.isInteger(n) || n < 10_000 || !salt || !hash) return false;
  const got = await derive(password, fromBase64Url(salt), n);
  return safeEqual(toBase64Url(got), hash);
}
