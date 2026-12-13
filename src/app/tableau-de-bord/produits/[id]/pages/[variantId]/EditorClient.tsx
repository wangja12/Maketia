"use client";
import { upload } from "@vercel/blob/client";
import { PageEditor } from "@/components/page/PageEditor.tsx";
import type { RenderProduct } from "@/components/page/PageRenderer.tsx";
import type { Angle, SalesPageContent } from "@/lib/core/salespage.ts";
import type { PageDesign } from "@/lib/core/design.ts";
import { rewriteBlock, saveVariantPage } from "../../../../pages-actions.ts";

/** Envoie une image de page dans le dossier « images » du produit et renvoie l'adresse qui la sert. */
async function uploadPageImage(file: File, userId: string, productId: string, driver: "blob" | "disk"): Promise<string> {
  const ext = ({ "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/avif": "avif" } as Record<string, string>)[file.type] ?? "jpg";
  const base = file.name.replace(/\.[^.]*$/, "").normalize("NFD").replace(/[^\w\-]+/g, "_").slice(0, 60) || "image";
  const safe = `${base}.${ext}`;
  let pathname: string;
  if (driver === "disk") {
    const res = await fetch(`/api/fichiers/disque?produit=${encodeURIComponent(productId)}&nom=${encodeURIComponent(safe)}&dossier=images`, { method: "PUT", body: file });
    const data = (await res.json()) as { pathname?: string; error?: string };
    if (!res.ok || !data.pathname) throw new Error(data.error || `erreur ${res.status}`);
    pathname = data.pathname;
  } else {
    const blob = await upload(`produits/${userId}/${productId}/images/${safe}`, file, { access: "private", handleUploadUrl: "/api/fichiers/upload" });
    pathname = blob.pathname;
  }
  return `/api/images?p=${encodeURIComponent(pathname)}`;
}

export function EditorClient(props: {
  productId: string;
  variantId: string;
  userId: string;
  driver: "blob" | "disk";
  product: RenderProduct;
  angle: Angle;
  content: SalesPageContent;
  design: PageDesign;
}) {
  const { productId, variantId, userId, driver } = props;
  return (
    <PageEditor
      product={props.product}
      angle={props.angle}
      initialContent={props.content}
      initialDesign={props.design}
      draftKey={variantId}
      onSave={(content, design) => saveVariantPage({ productId, variantId, content, design })}
      onRewrite={(label, current, instruction) => rewriteBlock({ productId, variantId, label, current, instruction })}
      uploadImage={(file) => uploadPageImage(file, userId, productId, driver)}
    />
  );
}
