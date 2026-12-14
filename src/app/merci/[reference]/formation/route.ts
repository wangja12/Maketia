// Bouton « Ouvrir ma formation » de la page de remerciement : ouvre la formation tout de suite,
// sans passer par l'e-mail de connexion (voir lib/auth/course-pass.ts).
import { one } from "@/lib/db/index.ts";
import { setCoursePass } from "@/lib/auth/course-pass.ts";
import { siteUrl } from "@/lib/env.ts";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ reference: string }> }) {
  const { reference } = await params;
  // ?produit=<id> : une formation incluse dans un pack.
  const wanted = new URL(req.url).searchParams.get("produit");
  const back = (path: string) => Response.redirect(`${siteUrl()}${path}`, 303);
  if (!/^MK-[A-Z0-9]{20}$/.test(reference)) return back("/");
  const row = await one<{ grant_id: string; product_id: string }>`
    select g.id as grant_id, g.product_id
    from orders o
    join access_grants g on g.order_id = o.id and not g.revoked
    join products p on p.id = g.product_id and p.type = 'course'
    where o.reference = ${reference} and o.status = 'paid'
      and g.product_id::text = coalesce(${wanted}, o.product_id::text)`;
  if (!row) return back(`/merci/${reference}`);
  await setCoursePass(row.grant_id, row.product_id);
  return back(`/formation/${row.product_id}`);
}
