import { one } from "@/lib/db/index.ts";
import { fail, json } from "@/lib/http.ts";
import { verifyJekoWebhook } from "@/lib/services/jeko.ts";
import { confirmPayment } from "@/lib/services/orders.ts";

/**
 * Webhook Jèko. On vérifie la signature (Jeko-Signature, HMAC-SHA256 du corps brut), puis on reconfirme
 * le paiement auprès de l'API avant de livrer : le contenu du webhook ne suffit jamais à lui seul.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  const ok = await verifyJekoWebhook(raw, req.headers.get("jeko-signature"), process.env.JEKO_WEBHOOK_SECRET);
  if (!ok) return fail("Signature invalide.", 401);

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return fail("JSON invalide.");
  }
  const ids = candidateIds(body);
  if (ids.length === 0) return json({ ok: true, ignored: "aucun identifiant" });

  // Une commande Jèko est retrouvée par l'identifiant de la demande de paiement ou par notre référence.
  const order = await one<{ reference: string }>`
    select reference from orders
    where payment_provider = 'jeko' and (provider_ref = any(${ids}::text[]) or reference = any(${ids}::text[]))
    limit 1`;
  if (!order) return json({ ok: true, ignored: "commande inconnue" });
  const status = await confirmPayment(order.reference);
  return json({ ok: true, status });
}

/** Identifiants possibles dans le corps (la forme exacte dépend de l'événement) : on ne garde que des chaînes courtes. */
function candidateIds(body: Record<string, unknown>): string[] {
  const out = new Set<string>();
  const visit = (o: unknown, depth: number) => {
    if (!o || typeof o !== "object" || depth > 3) return;
    for (const [k, v] of Object.entries(o as Record<string, unknown>)) {
      if (typeof v === "string" && v.length >= 5 && v.length <= 100 && /^(id|reference|paymentRequestId|payment_request_id)$/.test(k)) out.add(v);
      else if (typeof v === "object") visit(v, depth + 1);
    }
  };
  visit(body, 0);
  return [...out].slice(0, 10);
}
