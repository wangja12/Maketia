import { q } from "@/lib/db/index.ts";
import { fail, json } from "@/lib/http.ts";

const TYPES = new Set(["view", "scroll", "cta_click"]);
const DEPTHS = new Set([25, 50, 75, 100]);
const UUID = /^[0-9a-f-]{36}$/i;

/** Reçoit les événements de la page de vente (envoyés avec navigator.sendBeacon). */
export async function POST(req: Request) {
  let b: Record<string, unknown>;
  try {
    b = JSON.parse(await req.text());
  } catch {
    return fail("JSON invalide.");
  }
  const type = String(b.type ?? "");
  const productId = String(b.productId ?? "");
  const visitorId = String(b.visitorId ?? "").slice(0, 64);
  const variantId = typeof b.variantId === "string" && UUID.test(b.variantId) ? b.variantId : null;
  if (!TYPES.has(type) || !UUID.test(productId) || visitorId.length < 8) return fail("Événement invalide.");
  const value = type === "scroll" ? Number(b.value) : null;
  if (type === "scroll" && !DEPTHS.has(value as number)) return fail("Profondeur invalide.");
  const source = typeof b.source === "string" ? b.source.slice(0, 64) : null;

  try {
    await q`
      insert into events (product_id, variant_id, visitor_id, type, value, source)
      select p.id, (select v.id from page_variants v where v.id::text = ${variantId} and v.product_id = p.id), ${visitorId}, ${type}, ${value}, ${source}
      from products p where p.id::text = ${productId} and p.status = 'published'`;
  } catch {
    return fail("Événement refusé.", 400);
  }
  return json({ ok: true });
}
