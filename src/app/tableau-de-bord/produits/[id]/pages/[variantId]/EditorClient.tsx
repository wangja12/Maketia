"use client";
import { PageEditor } from "@/components/page/PageEditor.tsx";
import type { RenderProduct } from "@/components/page/PageRenderer.tsx";
import type { Angle, SalesPageContent } from "@/lib/core/salespage.ts";
import type { PageDesign } from "@/lib/core/design.ts";
import { rewriteBlock, saveVariantPage } from "../../../../pages-actions.ts";

export function EditorClient(props: { productId: string; variantId: string; product: RenderProduct; angle: Angle; content: SalesPageContent; design: PageDesign }) {
  const { productId, variantId } = props;
  return (
    <PageEditor
      product={props.product}
      angle={props.angle}
      initialContent={props.content}
      initialDesign={props.design}
      draftKey={variantId}
      onSave={(content, design) => saveVariantPage({ productId, variantId, content, design })}
      onRewrite={(label, current, instruction) => rewriteBlock({ productId, variantId, label, current, instruction })}
    />
  );
}
