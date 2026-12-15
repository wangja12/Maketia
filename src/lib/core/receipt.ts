// Reçu vérifiable (tests/receipt.test.ts) : un lien signé que le créateur ou l'acheteur peut ouvrir pour voir
// que Maketia a bien reçu le paiement. Il ne donne aucun accès au produit (ce n'est pas la référence de commande).
import { hmac } from "./tokens.ts";
import { safeEqual, toBase64Url } from "./encoding.ts";

export async function receiptCode(secret: string, orderId: string): Promise<string> {
  return toBase64Url(await hmac(secret, `recu:${orderId}`)).slice(0, 16);
}

export async function receiptValid(secret: string, orderId: string, code: string): Promise<boolean> {
  if (!/^[0-9a-f-]{36}$/i.test(orderId) || !/^[A-Za-z0-9_-]{16}$/.test(code)) return false;
  return safeEqual(code, await receiptCode(secret, orderId));
}

/** Masque l'e-mail de l'acheteur sur un reçu partagé : « a***@gmail.com ». */
export function maskEmail(email: string): string {
  const [user, domain] = email.split("@");
  if (!domain) return "***";
  return `${user.slice(0, 1)}***@${domain}`;
}
