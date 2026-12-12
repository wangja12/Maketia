import { one } from "@/lib/db/index.ts";
import { verifyPaystackSignature } from "@/lib/core/paystack-signature.ts";
import { confirmWithPaystack, secretForOrder } from "@/lib/services/orders.ts";
import { fail, json } from "@/lib/http.ts";

/**
 * Webhook Paystack. On lit la référence, on retrouve la commande, puis on vérifie la signature
 * avec la clé du compte qui a réellement encaissé. Enfin on reconfirme auprès de l'API avant de livrer.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  let event: { event?: string; data?: { reference?: string } };
  try {
    event = JSON.parse(raw);
  } catch {
    return fail("JSON invalide.");
  }
  const reference = event.data?.reference;
  if (!reference) return json({ ok: true });

  const order = await one<{ creator_id: string; payment_mode: string; amount_xof: number }>`
    select creator_id, payment_mode, amount_xof from orders where reference = ${reference}`;
  if (!order) return json({ ok: true, ignored: "commande inconnue" });

  const secret = await secretForOrder(order);
  const ok = await verifyPaystackSignature(raw, req.headers.get("x-paystack-signature"), secret);
  if (!ok) return fail("Signature invalide.", 401);

  if (event.event === "charge.success") {
    const status = await confirmWithPaystack(reference);
    return json({ ok: true, status });
  }
  return json({ ok: true });
}
