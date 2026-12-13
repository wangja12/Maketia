import { one } from "@/lib/db/index.ts";
import { env } from "@/lib/env.ts";
import { fail, json } from "@/lib/http.ts";
import { verifyGeniusPayWebhook } from "@/lib/services/geniuspay.ts";
import { confirmPayment } from "@/lib/services/orders.ts";

/**
 * Webhook GeniusPay. On vérifie la signature, puis on reconfirme le paiement auprès de l'API avant de livrer :
 * le contenu du webhook ne suffit jamais à lui seul.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  const ok = await verifyGeniusPayWebhook(
    raw,
    req.headers.get("x-webhook-signature"),
    req.headers.get("x-webhook-timestamp"),
    env("GENIUSPAY_WEBHOOK_SECRET"),
  );
  if (!ok) return fail("Signature invalide.", 401);

  let event: { event?: string; data?: { reference?: string; metadata?: { order_reference?: string } } };
  try {
    event = JSON.parse(raw);
  } catch {
    return fail("JSON invalide.");
  }
  if (!event.event?.startsWith("payment.")) return json({ ok: true });

  const providerRef = event.data?.reference ?? "";
  const order = await one<{ reference: string }>`select reference from orders where provider_ref = ${providerRef} and payment_provider = 'geniuspay'`;
  if (!order) return json({ ok: true, ignored: "commande inconnue" });
  const status = await confirmPayment(order.reference);
  return json({ ok: true, status });
}
