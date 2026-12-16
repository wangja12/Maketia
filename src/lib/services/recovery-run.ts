import "server-only";
import { one, q, toDate } from "../db/index.ts";
import { selectRecoverable, recoveryCode, type PendingOrder } from "../core/recovery.ts";
import { formatXof } from "../core/money.ts";
import { siteUrl } from "../env.ts";
import { sendMail } from "./email.ts";
import { queueFollowUp } from "./wa-followup.ts";
import { releaseDiscount } from "./discount-reserve.ts";

/**
 * Relance une fois, par e-mail, les personnes qui ont commencé un paiement sans le terminer ou dont le paiement a
 * échoué. Si l'acheteur l'a accepté au paiement, un message WhatsApp part aussi, depuis le numéro du créateur.
 */
export async function runRecovery(now = new Date()): Promise<{ sent: number }> {
  const since = new Date(now.getTime() - 49 * 3_600_000).toISOString();
  const rows = await q<{
    id: string;
    product_id: string;
    buyer_email: string;
    buyer_name: string | null;
    status: PendingOrder["status"];
    created_at: unknown;
    recovery_sent_at: unknown;
    amount_xof: number;
    title: string;
    slug: string;
  }>`
    select o.id, o.product_id, o.buyer_email, o.buyer_name, o.status, o.created_at, o.recovery_sent_at, o.amount_xof, p.title, p.slug
    from orders o join products p on p.id = o.product_id
    where o.created_at >= ${since}
    limit 5000`;
  const pending: PendingOrder[] = rows.map((r) => ({
    id: r.id,
    productId: r.product_id,
    buyerEmail: r.buyer_email,
    status: r.status,
    createdAt: toDate(r.created_at),
    recoverySentAt: r.recovery_sent_at ? toDate(r.recovery_sent_at) : null,
  }));
  const targets = selectRecoverable(pending, now);
  let sent = 0;
  for (const t of targets) {
    const row = rows.find((r) => r.id === t.id)!;
    const product = { title: row.title, slug: row.slug };

    // Marque d'abord la relance : en cas d'erreur d'envoi, on ne relance pas deux fois.
    const marked = await q`
      update orders set recovery_sent_at = ${now.toISOString()}, status = case when status = 'pending' then 'abandoned' else status end
      where id = ${t.id} and recovery_sent_at is null and status in ('pending', 'failed')
      returning id`;
    if (!marked.length) continue;
    await releaseDiscount({ id: t.id }).catch(() => {});

    const discount = await one<{ n: number }>`
      select count(*)::int as n from proposals
      where product_id = ${t.productId} and kind = 'recovery_discount' and status in ('accepted', 'applied')`;
    const count = discount?.n ?? 0;

    let link = `${siteUrl()}/p/${product.slug}?relance=1`;
    let offer = "";
    if (count > 0) {
      const code = recoveryCode();
      const expires = new Date(now.getTime() + 24 * 3_600_000);
      await q`
        insert into discounts (product_id, code, percent, buyer_email, expires_at)
        values (${t.productId}, ${code}, 10, ${t.buyerEmail}, ${expires.toISOString()})`;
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
    await queueFollowUp(t.id, t.status === "failed" ? "failed" : "abandoned").catch((e) => console.error("[recovery] whatsapp", e));
  }
  return { sent };
}
