import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { adminClient } from "@/lib/supabase/admin.ts";
import { currentUser } from "@/lib/supabase/server.ts";
import { SalesPage, type PublicProduct, type PublicVariant } from "@/components/SalesPage.tsx";

async function load(slug: string) {
  const db = adminClient();
  const { data: product } = await db
    .from("products")
    .select("id, creator_id, title, type, price_xof, status, bump_title, bump_description, bump_price_xof")
    .eq("slug", slug)
    .single();
  if (!product) return null;
  const { data: variants } = await db
    .from("page_variants")
    .select("id, label, status, weight, content")
    .eq("product_id", product.id)
    .order("label");
  return { product, variants: variants ?? [] };
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const data = await load(slug);
  if (!data || data.product.status !== "published") return { title: "Maketia" };
  return { title: data.product.title };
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
  if (product.status !== "published" && !isOwner) notFound();
  if (sp.variante && isOwner) forcedLabel = sp.variante;

  const variants: PublicVariant[] = data.variants
    .filter((v) => forcedLabel ? v.label === forcedLabel : v.status !== "paused")
    .map((v) => ({ id: v.id, label: v.label, status: v.status, weight: v.weight, content: v.content }));

  const publicProduct: PublicProduct = {
    id: product.id,
    title: product.title,
    type: product.type,
    priceXof: product.price_xof,
    bump:
      product.bump_price_xof != null && product.bump_title
        ? { title: product.bump_title, description: product.bump_description, priceXof: product.bump_price_xof }
        : null,
  };
  return <SalesPage product={publicProduct} variants={variants} forcedLabel={forcedLabel} />;
}
