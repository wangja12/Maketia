import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { one, q } from "@/lib/db/index.ts";
import { currentUser } from "@/lib/auth/index.ts";
import { parseCreation, parsePersonalization } from "@/lib/core/made-to-order.ts";
import { bannerFor, effectivePrice, parseCheckoutFields, salesCountLabel, spotsLeft, type CountDisplay } from "@/lib/core/selling.ts";
import { openWaConfigured } from "@/lib/services/openwa.ts";
import { SalesPage, type PublicProduct, type PublicVariant } from "@/components/SalesPage.tsx";
import { payMethodsFor } from "@/lib/core/pay-methods.ts";
import { activeProvider } from "@/lib/services/payments.ts";
import { pageExtras } from "@/lib/services/page-extras.ts";
import { exitOfferFor } from "@/lib/services/affiliation.ts";
import { creatorAdIds } from "@/lib/services/ads.ts";
import { waLink, waPhone } from "@/lib/core/whatsapp.ts";
import { siteUrl } from "@/lib/env.ts";

async function load(slug: string) {
  const product = await one<{
    id: string;
    creator_id: string;
    title: string;
    type: "file" | "course";
    price_xof: number;
    status: string;
    bump_title: string | null;
    bump_description: string | null;
    bump_price_xof: number | null;
    personalization: unknown;
    creation: unknown;
    sale_price_xof: number | null;
    sale_ends_at: Date | null;
    sale_renew_days: number | null;
    checkout_fields: unknown;
    banner: unknown;
    sales_limit: number | null;
    sales_count_display: string;
    unlisted: boolean;
    sold: number;
    ai_seller: boolean;
    creator_whatsapp: string | null;
    wa_ready: boolean;
    creator_name: string | null;
  }>`
    select id, creator_id, title, type, price_xof, status, bump_title, bump_description, bump_price_xof, personalization, creation,
           sale_price_xof, sale_ends_at, sale_renew_days, checkout_fields, banner, sales_limit, sales_count_display, unlisted,
           (select count(*)::int from orders o where o.product_id = products.id and o.status = 'paid' and o.kind = 'main') as sold,
           ai_seller, (select whatsapp from profiles c where c.id = products.creator_id) as creator_whatsapp,
           coalesce((select c.wa_followups and c.wa_status = 'ready' and c.wa_session_id is not null from profiles c where c.id = products.creator_id), false) as wa_ready,
           (select display_name from profiles c where c.id = products.creator_id) as creator_name
    from products where slug = ${slug}`;
  if (!product) return null;
  const variants = await q<{ id: string; label: string; status: string; weight: number; angle: string; content: unknown; design: unknown; custom_html: string | null; ai_written: boolean; created_by: string | null }>`
    select id, label, status, weight, angle, content, design, custom_html, ai_written, created_by from page_variants where product_id = ${product.id} order by label`;
  return { product, variants };
}

function askFor(personalization: unknown, creation: unknown): PublicProduct["ask"] {
  const p = parsePersonalization(personalization);
  const c = parseCreation(creation);
  if (!p && !c) return null;
  return { nameLabel: p?.label ?? null, file: c ? { label: c.inputLabel, kind: c.kind } : null };
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const data = await load(slug);
  if (!data || data.product.status !== "published") return { title: "Page introuvable", robots: { index: false } };
  const first = data.variants.find((v) => v.status !== "paused")?.content as { headline?: string; subheadline?: string } | undefined;
  const description = (first?.subheadline || first?.headline || data.product.title).slice(0, 160);
  return {
    title: { absolute: data.product.title },
    description,
    alternates: { canonical: `/p/${slug}` },
    // Produit masqué : visible seulement avec le lien, jamais dans les moteurs de recherche.
    ...(data.product.unlisted ? { robots: { index: false, follow: false } } : {}),
    openGraph: { type: "website", title: first?.headline || data.product.title, description },
  };
}

export default async function PublicProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ variante?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const data = await load(slug);
  if (!data) return notFound();
  const { product } = data;

  // Un aperçu (brouillon, variante en pause) n'est visible que par le créateur.
  let forcedLabel: string | null = null;
  const user = sp.variante || product.status !== "published" ? await currentUser() : null;
  const isOwner = !!user && user.id === product.creator_id;
  if (product.status !== "published" && !isOwner) return notFound();
  if (sp.variante && isOwner) forcedLabel = sp.variante;

  const variants: PublicVariant[] = data.variants
    .filter((v) => forcedLabel ? v.label === forcedLabel : v.status !== "paused")
    .map((v) => ({
      id: v.id,
      label: v.label,
      status: v.status as PublicVariant["status"],
      weight: v.weight,
      angle: v.angle as PublicVariant["angle"],
      content: v.content as PublicVariant["content"],
      design: (v.design as PublicVariant["design"]) ?? null,
      codeHtml: v.custom_html,
      aiWritten: v.ai_written || v.created_by === "ia",
    }));

  const extras = await pageExtras(product.id);
  const sale = effectivePrice(product);
  const publicProduct: PublicProduct = {
    ...extras,
    id: product.id,
    title: product.title,
    type: product.type,
    priceXof: sale.price,
    compareAtXof: sale.compareAt,
    banner: bannerFor(product.banner, sale),
    spotsLeft: spotsLeft(product.sales_limit, product.sold),
    salesLabel: salesCountLabel(product.sold, (product.sales_count_display as CountDisplay) ?? "hidden"),
    fields: parseCheckoutFields(product.checkout_fields),
    bump:
      product.bump_price_xof != null && product.bump_title
        ? { title: product.bump_title, description: product.bump_description, priceXof: product.bump_price_xof }
        : null,
    ask: askFor(product.personalization, product.creation),
    assistant: product.ai_seller
      ? { whatsappHref: waPhone(product.creator_whatsapp) ? waLink(`Bonjour, j'ai une question sur « ${product.title} » : `, product.creator_whatsapp) : null }
      : null,
    whatsappOptIn: product.wa_ready && (await openWaConfigured()) ? { from: product.creator_name || "le créateur" } : null,
    payMethods: payMethodsFor(activeProvider()),
  };
  // Offre de départ (choix du créateur) : seulement sur la page en ligne, jamais en aperçu.
  let exitOffer = null;
  if (product.status === "published" && !forcedLabel) {
    try {
      exitOffer = await exitOfferFor(product, `${product.id}:${new Date().toISOString().slice(0, 13)}`);
    } catch (e) {
      console.error("[page] offre de départ", e);
    }
  }
  const adIds = await creatorAdIds(product.creator_id).catch(() => null);
  // Données structurées : ce que Google et les assistants IA lisent du produit (seulement des faits vrais).
  const first = variants[0]?.content as { subheadline?: string; headline?: string } | undefined;
  const ld = product.status === "published" && !product.unlisted && !forcedLabel
    ? {
        "@context": "https://schema.org",
        "@type": "Product",
        name: product.title,
        description: (first?.subheadline || first?.headline || product.title).slice(0, 300),
        category: product.type === "course" ? "Formation en ligne" : "Produit numérique",
        url: `${siteUrl()}/p/${slug}`,
        offers: {
          "@type": "Offer",
          price: sale.price,
          priceCurrency: "XOF",
          availability: publicProduct.spotsLeft === 0 ? "https://schema.org/SoldOut" : "https://schema.org/InStock",
          url: `${siteUrl()}/p/${slug}`,
          ...(sale.compareAt && product.sale_ends_at ? { priceValidUntil: new Date(product.sale_ends_at).toISOString().slice(0, 10) } : {}),
        },
      }
    : null;
  return (
    <>
      {ld && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />}
      <SalesPage product={publicProduct} variants={variants} forcedLabel={forcedLabel} exitOffer={exitOffer} adIds={adIds} />
    </>
  );
}
