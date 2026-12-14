import { one } from "@/lib/db/index.ts";
import { fail, json } from "@/lib/http.ts";
import { env } from "@/lib/env.ts";
import { signToken } from "@/lib/core/tokens.ts";
import { INPUT_MAX_BYTES, inputMime, parseCreation } from "@/lib/core/made-to-order.ts";
import { safeFileName, storeBytes } from "@/lib/storage.ts";
import { clientIp, overLimit } from "@/lib/services/ratelimit.ts";

/**
 * Fichier joint par l'acheteur avant de payer un produit fait sur commande (plan de maison en PDF ou en image).
 * Le fichier est vérifié (type réel, taille), rangé en privé, et la page reçoit un jeton signé à joindre au paiement.
 */
export async function POST(req: Request) {
  if (await overLimit("commande-fichier", clientIp(req.headers), 12, 60)) return fail("Trop d'envois. Réessaie dans une heure.", 429);
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return fail("Envoi invalide. Le fichier doit faire moins de 4 Mo.");
  }
  const productId = String(form.get("productId") ?? "");
  const file = form.get("file");
  if (!(file instanceof File)) return fail("Choisis un fichier.");
  if (file.size > INPUT_MAX_BYTES) return fail("Fichier trop lourd : 4 Mo au maximum. Une photo du plan ou un PDF allégé suffit.");
  if (file.size < 100) return fail("Ce fichier est vide.");

  const product = await one<{ id: string; status: string; creation: unknown }>`
    select id, status, creation from products where id::text = ${productId}`;
  if (!product || product.status !== "published" || !parseCreation(product.creation)) return fail("Produit indisponible.", 404);

  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = inputMime(file.name, bytes.subarray(0, 16));
  if (!mime) return fail("Envoie un PDF ou une image (JPG, PNG, WEBP).");

  const name = safeFileName(file.name).slice(0, 80);
  const path = `commandes/${crypto.randomUUID()}/${name}`;
  try {
    await storeBytes(path, bytes, mime);
  } catch (e) {
    console.error("[commande-fichier]", e);
    return fail("Le fichier n'a pas pu être enregistré. Réessaie.", 500);
  }
  const token = await signToken({ exp: Math.floor(Date.now() / 1000) + 3 * 3600, k: "input", p: product.id, path, n: name }, env("DOWNLOAD_TOKEN_SECRET"));
  return json({ token, name });
}
