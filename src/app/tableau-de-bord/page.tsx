import { currentUser } from "@/lib/auth/index.ts";
import { one, q } from "@/lib/db/index.ts";
import { answerProposal } from "./actions.ts";
import { HomeView } from "./HomeView.tsx";
import { greeting, shortName } from "./greeting.ts";
import { nextActions } from "@/lib/core/next-action.ts";

export const metadata = { title: "Accueil" };

export default async function Dashboard() {
  const user = (await currentUser())!;
  const week = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const [products, stats, proposals, profile, recent] = await Promise.all([
    q<{ id: string; title: string; status: string; price_xof: number; sales: number; amount: number }>`
      select p.id, p.title, p.status, p.price_xof,
             count(o.id)::int as sales, coalesce(sum(o.amount_xof), 0)::int as amount
      from products p left join orders o on o.product_id = p.id and o.status = 'paid'
      where p.creator_id = ${user.id} and p.status <> 'archived'
      group by p.id order by amount desc, p.created_at desc`,
    one<{ total: number; week: number; clients: number }>`
      select coalesce(sum(amount_xof), 0)::int as total,
             coalesce(sum(amount_xof) filter (where paid_at >= ${week}), 0)::int as week,
             count(distinct lower(buyer_email))::int as clients
      from orders where creator_id = ${user.id} and status = 'paid'`,
    q<{ id: string; message: string }>`
      select id, message from proposals where creator_id = ${user.id} and status = 'pending' order by created_at desc limit 5`,
    one<{ payout_status: string; display_name: string | null; shop_slug: string | null }>`
      select payout_status, display_name, shop_slug from profiles where id = ${user.id}`,
    q<{ id: string; title: string; amount: number; paid_at: Date | string }>`
      select o.id, p.title, o.amount_xof as amount, o.paid_at
      from orders o join products p on p.id = o.product_id
      where o.creator_id = ${user.id} and o.status = 'paid' and o.paid_at is not null
      order by o.paid_at desc limit 5`,
  ]);
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const sig = await one<{ published: number; no_page: number; visitors: number; starts: number; paid30: number; paid_total: number; abandoned7: number; discounts: number; kyc_status: string }>`
    select
      (select count(*)::int from products where creator_id = ${user.id} and status = 'published') as published,
      (select count(*)::int from products p where p.creator_id = ${user.id} and p.status <> 'archived'
         and not exists (select 1 from page_variants v where v.product_id = p.id and v.status in ('active', 'winner'))) as no_page,
      (select count(distinct e.visitor_id)::int from events e join products p on p.id = e.product_id
         where p.creator_id = ${user.id} and e.type = 'view' and e.created_at >= ${since}) as visitors,
      (select count(*)::int from events e join products p on p.id = e.product_id
         where p.creator_id = ${user.id} and e.type = 'checkout_start' and e.created_at >= ${since}) as starts,
      (select count(*)::int from orders where creator_id = ${user.id} and status = 'paid' and paid_at >= ${since}) as paid30,
      (select count(*)::int from orders where creator_id = ${user.id} and status = 'paid') as paid_total,
      (select count(*)::int from orders where creator_id = ${user.id} and status in ('pending', 'abandoned', 'failed') and created_at >= ${week}) as abandoned7,
      (select count(*)::int from discounts d join products p on p.id = d.product_id where p.creator_id = ${user.id} and d.expires_at > now() and d.used_at is null) as discounts,
      (select kyc_status from profiles where id = ${user.id}) as kyc_status`;
  const actions = nextActions({
    products: products.length,
    published: sig?.published ?? 0,
    productsWithoutLivePage: sig?.no_page ?? 0,
    visitors30: sig?.visitors ?? 0,
    checkoutStarts30: sig?.starts ?? 0,
    paid30: sig?.paid30 ?? 0,
    paidTotal: sig?.paid_total ?? 0,
    payoutReady: profile?.payout_status === "active" || profile?.payout_status === "pending",
    kycStatus: sig?.kyc_status ?? "none",
    abandoned7: sig?.abandoned7 ?? 0,
    activeDiscounts: sig?.discounts ?? 0,
    hasShop: !!profile?.shop_slug,
  });
  const top = products.slice(0, 5).map((p) => ({ id: p.id, title: p.title, status: p.status, price: p.price_xof, sales: p.sales, amount: p.amount }));

  return (
    <HomeView
      greeting={greeting()}
      name={shortName(profile?.display_name, user.email)}
      payoutReady={profile?.payout_status === "active" || profile?.payout_status === "pending"}
      totalRevenue={stats?.total ?? 0}
      revenue7={stats?.week ?? 0}
      clients={stats?.clients ?? 0}
      shopUrl={profile?.shop_slug ? `/boutique/${profile.shop_slug}` : null}
      decisions={proposals}
      actions={products.length ? actions : []}
      steps={[
        { key: "produit", label: "Ajouter un produit", hint: "Maketia écrit la page de vente pour toi.", done: products.length > 0, href: "/tableau-de-bord/produits/nouveau" },
        { key: "vente", label: "Mettre un produit en vente", hint: "Un clic sur « Publier » dans la fiche du produit.", done: (sig?.published ?? 0) > 0, href: "/tableau-de-bord/produits" },
        { key: "numero", label: "Ajouter ton numéro Mobile Money", hint: "Pour recevoir tes gains.", done: profile?.payout_status === "active" || profile?.payout_status === "pending", href: "/tableau-de-bord/reglages" },
        { key: "boutique", label: "Créer ta boutique", hint: "Une adresse qui montre tous tes produits.", done: !!profile?.shop_slug, href: "/tableau-de-bord/reglages" },
        { key: "partage", label: "Partager ton lien", hint: "Sur WhatsApp, TikTok ou Facebook.", done: (sig?.visitors ?? 0) > 0, href: "/tableau-de-bord/produits" },
        { key: "premiere", label: "Faire ta première vente", hint: "Elle apparaîtra dans Ventes avec son reçu vérifié.", done: (sig?.paid_total ?? 0) > 0, href: "/tableau-de-bord/ventes" },
      ]}
      top={top}
      recent={recent.map((r) => ({ id: r.id, title: r.title, amount: r.amount, paidAt: new Date(r.paid_at).toISOString() }))}
      hasProducts={products.length > 0}
      decisionForm={(p) => (
        <>
          <p>{p.message}</p>
          <div className="row">
            <form action={answerProposal}>
              <input type="hidden" name="id" value={p.id} />
              <input type="hidden" name="decision" value="yes" />
              <button type="submit">Oui, applique</button>
            </form>
            <form action={answerProposal}>
              <input type="hidden" name="id" value={p.id} />
              <input type="hidden" name="decision" value="no" />
              <button type="submit" className="secondary">Non</button>
            </form>
          </div>
        </>
      )}
    />
  );
}
