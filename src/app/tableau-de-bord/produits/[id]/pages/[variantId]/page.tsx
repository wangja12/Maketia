import Link from "next/link";
import { notFound } from "next/navigation";
import { currentUser } from "@/lib/auth/index.ts";
import { storageDriver } from "@/lib/storage.ts";
import { one } from "@/lib/db/index.ts";
import { ANGLES, type Angle, type SalesPageContent } from "@/lib/core/salespage.ts";
import { defaultDesign, parseDesign } from "@/lib/core/design.ts";
import { EditorClient } from "./EditorClient.tsx";

export default async function EditPagePage({ params }: { params: Promise<{ id: string; variantId: string }> }) {
  const { id, variantId } = await params;
  const user = await currentUser();
  if (!user) return notFound();
  const row = await one<{ title: string; type: "file" | "course"; price_xof: number; label: string; angle: Angle; content: SalesPageContent; design: unknown }>`
    select p.title, p.type, p.price_xof, v.label, v.angle, v.content, v.design
    from page_variants v join products p on p.id = v.product_id
    where v.id = ${variantId} and p.id = ${id} and p.creator_id = ${user.id}`;
  if (!row) return notFound();
  const design = row.design ? parseDesign(row.design, row.angle) : defaultDesign(row.angle);
  return (
    <>
      <p><Link href={`/tableau-de-bord/produits/${id}`}>← {row.title}</Link></p>
      <h1>Page {row.label} · {ANGLES[row.angle]?.label ?? row.angle}</h1>
      <p className="small muted">
        Si cette page est en test, une modification change ce que voient les prochains visiteurs : compare les chiffres sur une période où
        la page n'a pas changé.
      </p>
      <EditorClient
        productId={id}
        variantId={variantId}
        userId={user.id}
        driver={storageDriver()}
        product={{ title: row.title, type: row.type, priceXof: row.price_xof }}
        angle={row.angle}
        content={row.content}
        design={design}
      />
    </>
  );
}
