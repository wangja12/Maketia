import "server-only";
import { one, q } from "../db/index.ts";
import type { ProductBrief } from "../core/salespage.ts";

/** Description du produit envoyée à l'IA. */
export async function loadBrief(productId: string): Promise<ProductBrief> {
  const product = await one<{ title: string; type: "file" | "course"; price_xof: number; brief: Record<string, unknown> }>`
    select title, type, price_xof, brief from products where id = ${productId}`;
  if (!product) throw new Error("Produit introuvable.");
  const [files, lessons] = await Promise.all([
    q<{ filename: string }>`select filename from product_files where product_id = ${productId} and not is_bump`,
    q<{ title: string }>`select title from lessons where product_id = ${productId} order by position`,
  ]);
  return {
    ...(product.brief as { audience: string; problem: string; result: string; bonus: string | null }),
    title: product.title,
    type: product.type,
    priceXof: product.price_xof,
    outline: [...lessons.map((l) => l.title), ...files.map((f) => f.filename)].slice(0, 30),
  };
}
