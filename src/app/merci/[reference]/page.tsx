import Link from "next/link";
import { notFound } from "next/navigation";
import { one, q } from "@/lib/db/index.ts";
import { confirmPayment } from "@/lib/services/orders.ts";
import { downloadLink } from "@/lib/services/downloads.ts";
import { downloadAllowed } from "@/lib/core/file-kinds.ts";
import { formatXof } from "@/lib/core/money.ts";
import { MerciPaid } from "./MerciPaid.tsx";
import { AutoRefresh } from "./AutoRefresh.tsx";
import { CreationStatus } from "./CreationStatus.tsx";
import { creationForOrder } from "@/lib/services/creation.ts";
import { receiptUrl } from "@/lib/services/receipts.ts";
import { siteUrl } from "@/lib/env.ts";
import { fillTags } from "@/lib/core/selling.ts";
import { maketiaOfferAfter } from "@/lib/services/affiliation.ts";
import { creatorAdIds } from "@/lib/services/ads.ts";
import { AdPixels, PurchasePixel } from "@/components/AdPixels.tsx";

export const dynamic = "force-dynamic";
export const metadata = { title: "Merci pour ton achat", robots: { index: false, follow: false } };

/**
 * Page de retour après paiement. La référence est longue et aléatoire : elle sert de clé d'accès,
 * c'est pourquoi elle est aussi envoyée par e-mail à l'acheteur.
 */
export default async function ThankYou({ params, searchParams }: { params: Promise<{ reference: string }>; searchParams: Promise<{ erreur?: string }> }) {
  const { reference } = await params;
  if (!/^MK-[A-Z0-9]{20}$/.test(reference)) return notFound();
  const order = await one<{
    id: string;
    status: string;
    amount_xof: number;
    buyer_email: string;
    product_id: string;
    title: string;
    type: "file" | "course";
    slug: string;
    download_ttl_hours: number;
    kind: string;
    delivers_access: boolean;
    upsell_title: string | null;
    upsell_description: string | null;
    upsell_price_xof: number | null;
    parent_reference: string | null;
    parent_upsell_title: string | null;
    creator_id: string;
    after_purchase: string | null;
    buyer_name: string | null;
  }>`
    select o.id, o.creator_id, o.status, o.amount_xof, o.buyer_email, o.product_id, p.title, p.type, p.slug, p.download_ttl_hours,
           o.kind, o.delivers_access, p.upsell_title, p.upsell_description, p.upsell_price_xof,
           po.reference as parent_reference, pp.upsell_title as parent_upsell_title, p.after_purchase, o.buyer_name
    from orders o
    join products p on p.id = o.product_id
    left join orders po on po.id = o.parent_order_id
    left join products pp on pp.id = po.product_id
    where o.reference = ${reference}`;
  if (!order) return notFound();

  let status = order.status;
  if (status === "pending" || status === "abandoned") {
    try {
      status = await confirmPayment(reference);
    } catch (e) {
      console.error("[merci]", e);
    }
  }
  const product = order;

  if (status !== "paid") {
    const failed = status === "failed" || status === "abandoned";
    const sp = await searchParams;
    const errors: Record<string, string> = {
      limite: "Trop de tentatives. Réessaie dans une heure.",
      encours: "Le paiement est peut-être encore en cours : attends quelques minutes avant de réessayer.",
      commande: "Cette commande ne peut pas être relancée ici : repasse par la page du produit.",
      ancienne: "Cette commande est trop ancienne : repasse par la page du produit.",
      indisponible: "Le paiement n'a pas pu s'ouvrir. Réessaie dans un instant.",
    };
    const errorText = sp.erreur ? errors[sp.erreur] ?? null : null;
    const retry = (
      <form action="/api/commande/reessayer" method="post" className="row">
        <input type="hidden" name="reference" value={reference} />
        <button type="submit">Réessayer le paiement</button>
      </form>
    );
    if (failed) {
      return (
        <main className="container narrow">
          <h1>Le paiement n'est pas passé</h1>
          {errorText && <p className="notice">{errorText}</p>}
          <p>Ton paiement pour « {product.title} » n'a pas abouti. Aucun montant n'a été pris pour cette commande.</p>
          <p className="muted">Causes fréquentes : solde Mobile Money insuffisant, code secret refusé, ou validation trop tardive sur le téléphone. Tu peux réessayer avec le même numéro ou un autre moyen.</p>
          {retry}
          <p className="small"><Link href={`/p/${product.slug}`}>Revenir à la page du produit</Link></p>
        </main>
      );
    }
    return (
      <main className="container narrow">
        {errorText && <p className="notice">{errorText}</p>}
        <h1>Paiement en attente</h1>
        <p>
          Nous n'avons pas encore la confirmation du paiement pour « {product.title} ». Si tu viens de valider sur ton téléphone,
          cette page se met à jour toute seule dès que le paiement est confirmé.
        </p>
        <AutoRefresh />
        <div className="row">
          <a className="button" href={`/merci/${reference}`}>Recharger</a>
          <Link className="button secondary" href={`/p/${product.slug}`}>Revenir à la page</Link>
        </div>
        <p className="small muted">Rien ne se passe après plusieurs minutes ? Tu peux relancer le paiement.</p>
        {retry}
      </main>
    );
  }

  // Offre après paiement livrée par le créateur (service) : pas de fichier, le créateur prend contact.
  if (order.kind === "upsell" && !order.delivers_access) {
    return (
      <main className="container narrow">
        <h1>Merci, c'est ajouté.</h1>
        <p>
          Ton paiement de {formatXof(order.amount_xof)} pour « {order.parent_upsell_title ?? "l'offre"} » est confirmé. Le créateur va te
          contacter à {order.buyer_email} pour la suite.
        </p>
        {order.parent_reference && (
          <Link className="button secondary" href={`/merci/${order.parent_reference}`}>Revenir à mon premier achat</Link>
        )}
      </main>
    );
  }

  // Offre après paiement : affichée une fois le premier achat payé, tant qu'elle n'a pas été prise.
  let upsell: { title: string; pitch: string | null; priceXof: number } | null = null;
  if (order.kind === "main" && order.upsell_title && order.upsell_price_xof != null) {
    const taken = await one<{ n: number }>`
      select count(*)::int as n from orders where parent_order_id = ${order.id} and kind = 'upsell' and status = 'paid'`;
    if (!taken || taken.n === 0) upsell = { title: order.upsell_title, pitch: order.upsell_description, priceXof: order.upsell_price_xof };
  }

  // Offre Maketia : après l'offre du créateur, seulement si le créateur l'accepte et que rien ne lui fait concurrence.
  let maketiaOffer: Awaited<ReturnType<typeof maketiaOfferAfter>> = null;
  if (order.kind === "main") {
    try {
      maketiaOffer = await maketiaOfferAfter({ ...order, reference });
    } catch (e) {
      console.error("[merci] offre Maketia", e);
    }
  }

  const grant = await one<{ id: string; includes_bump: boolean }>`
    select id, includes_bump from access_grants where order_id = ${order.id} and product_id = ${order.product_id} and not revoked`;
  // Pack : les autres produits ouverts par cette commande.
  const packGrants = await q<{ id: string; product_id: string; title: string; type: "file" | "course"; download_ttl_hours: number }>`
    select g.id, g.product_id, p.title, p.type, p.download_ttl_hours
    from access_grants g join products p on p.id = g.product_id
    where g.order_id = ${order.id} and g.product_id <> ${order.product_id} and not g.revoked
    order by p.title`;
  const pack = await Promise.all(
    packGrants.map(async (g) => {
      if (g.type === "course") return { id: g.product_id, title: g.title, type: g.type, href: `/merci/${reference}/formation?produit=${g.product_id}`, files: [] };
      const fs = await q<{ id: string; filename: string; size_bytes: string | number | null; sha256: string | null; scan_status: string | null }>`
        select id, filename, size_bytes, sha256, scan_status from product_files where product_id = ${g.product_id} and not is_bump
        and coalesce(scan_status, '') not in ('blocked', 'mismatch') order by created_at`;
      const files = await Promise.all(fs.map(async (f) => ({ id: f.id, filename: f.filename, size: Number(f.size_bytes ?? 0), sha256: f.sha256, ready: downloadAllowed(f.filename, f.scan_status), url: await downloadLink(g.id, f.id, g.download_ttl_hours) })));
      return { id: g.product_id, title: g.title, type: g.type, href: null, files };
    }),
  );
  const files = grant
    ? await q<{ id: string; filename: string; is_bump: boolean; size_bytes: string | number | null; sha256: string | null; scan_status: string | null }>`
        select id, filename, is_bump, size_bytes, sha256, scan_status from product_files where product_id = ${order.product_id}
        and coalesce(scan_status, '') not in ('blocked', 'mismatch') order by created_at`
    : [];
  const deliverable = files.filter((f) => !f.is_bump || grant?.includes_bump);
  const links = grant
    ? await Promise.all(deliverable.map(async (f) => ({ ...f, ready: downloadAllowed(f.filename, f.scan_status), url: await downloadLink(grant.id, f.id, product.download_ttl_hours) })))
    : [];

  const creation = await creationForOrder(order.id).catch((e) => {
    console.error("[merci] création", e);
    return null;
  });
  const adIds = await creatorAdIds(order.creator_id).catch(() => null);
  const receiptHref = await receiptUrl(order.id).catch(() => null);
  return (
    <>
    {adIds && <AdPixels ids={adIds} />}
    <PurchasePixel reference={reference} id={order.product_id} title={product.title} value={order.amount_xof} />
    <MerciPaid
      reference={reference}
      title={product.title}
      amountXof={order.amount_xof}
      email={order.buyer_email}
      type={product.type}
      ttlHours={product.download_ttl_hours}
      links={links.map((l) => ({ id: l.id, filename: l.filename, url: l.url, size: Number(l.size_bytes ?? 0), sha256: l.sha256, ready: l.ready }))}
      upsell={upsell}
      maketiaOffer={maketiaOffer && { productId: maketiaOffer.productId, title: maketiaOffer.title, pitch: maketiaOffer.pitch, priceXof: maketiaOffer.priceXof }}
      parentReference={order.kind !== "main" ? order.parent_reference : null}
      pack={pack}
      receiptHref={receiptHref}
      siteOrigin={siteUrl()}
      instructions={order.after_purchase ? fillTags(order.after_purchase, { name: order.buyer_name, product: product.title, email: order.buyer_email, link: `/merci/${reference}` }) : null}
      creation={creation && (
        <CreationStatus
          reference={reference}
          email={order.buyer_email}
          kind={creation.kind}
          status={creation.status}
          step={creation.step}
          files={creation.files}
          manualLink={creation.manualLink}
        />
      )}
    />
    </>
  );
}
