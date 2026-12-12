import "server-only";
import { adminClient } from "../supabase/admin.ts";
import { selectRecoverable, recoveryCode, type PendingOrder } from "../core/recovery.ts";
import { formatXof } from "../core/money.ts";
import { siteUrl } from "../env.ts";
import { sendMail } from "./email.ts";

/** Relance une fois, par e-mail, les personnes qui ont commencé un paiement sans le terminer. */
export async function runRecovery(now = new Date()): Promise<{ sent: number }> {
  const db = adminClient();
  const since = new Date(now.getTime() - 49 * 3_600_000).toISOString();
  const { data } = await db
    .from("orders")
    .select("id, product_id, buyer_email, buyer_name, status, created_at, recovery_sent_at, amount_xof, products(title, slug)")
    .gte("created_at", since)
    .limit(5000);
  const rows = data ?? [];
  const pending: PendingOrder[] = rows.map((r) => ({
    id: r.id,
    productId: r.product_id,
    buyerEmail: r.buyer_email,
    status: r.status,
    createdAt: new Date(r.created_at),
    recoverySentAt: r.recovery_sent_at ? new Date(r.recovery_sent_at) : null,
  }));
  const targets = selectRecoverable(pending, now);
  let sent = 0;
  for (const t of targets) {
    const row = rows.find((r) => r.id === t.id)!;
    const product = (Array.isArray(row.products) ? row.products[0] : row.products) as { title: string; slug: string } | null;
    if (!product) continue;

    // Marque d'abord la relance : en cas d'erreur d'envoi, on ne relance pas deux fois.
    const { data: marked } = await db
      .from("orders")
      .update({ recovery_sent_at: now.toISOString(), status: "abandoned" })
      .eq("id", t.id)
      .is("recovery_sent_at", null)
      .select("id");
    if (!marked?.length) continue;

    const { count } = await db
      .from("proposals")
      .select("id", { count: "exact", head: true })
      .eq("product_id", t.productId)
      .eq("kind", "recovery_discount")
      .in("status", ["accepted", "applied"]);

    let link = `${siteUrl()}/p/${product.slug}?relance=1`;
    let offer = "";
    if ((count ?? 0) > 0) {
      const code = recoveryCode();
      const expires = new Date(now.getTime() + 24 * 3_600_000);
      await db.from("discounts").insert({ product_id: t.productId, code, percent: 10, buyer_email: t.buyerEmail, expires_at: expires.toISOString() });
      link += `&code=${code}`;
      const price = Math.round(row.amount_xof * 0.9);
      offer = `\n\nPour t'aider à te décider, voici 10 % de réduction valables 24 heures : ${formatXof(price)} au lieu de ${formatXof(row.amount_xof)}. Le code ${code} est déjà appliqué dans le lien.`;
    }

    try {
      await sendMail({
        to: t.buyerEmail,
        subject: `Ton paiement pour « ${product.title} » n'est pas allé au bout`,
        text: `Bonjour${row.buyer_name ? " " + row.buyer_name : ""},\n\nTu as commencé à acheter « ${product.title} », mais le paiement ne s'est pas terminé. Ça arrive souvent avec Mobile Money : une validation oubliée sur le téléphone, ou un solde un peu juste.${offer}\n\nTu peux reprendre ici : ${link}\n\nSi tu as déjà payé, ignore ce message : ton accès t'a été envoyé dans un autre e-mail.`,
      });
      sent++;
    } catch (e) {
      console.error("[recovery]", e);
    }
  }
  return { sent };
}
