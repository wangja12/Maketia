import { currentUser } from "@/lib/auth/index.ts";
import { one, q } from "@/lib/db/index.ts";
import { answerProposal } from "./actions.ts";
import { HomeView } from "./HomeView.tsx";
import { greeting, shortName } from "./greeting.ts";

export const metadata = { title: "Accueil" };

export default async function Dashboard() {
  const user = (await currentUser())!;
  const week = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const [products, stats, proposals, profile] = await Promise.all([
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
  ]);
  const top = products.slice(0, 5).map((p) => ({ id: p.id, title: p.title, status: p.status, price: p.price_xof, sales: p.sales, amount: p.amount }));

  return (
    <HomeView
      greeting={greeting()}
      name={shortName(profile?.display_name, user.email)}
      payoutReady={profile?.payout_status === "active"}
      totalRevenue={stats?.total ?? 0}
      revenue7={stats?.week ?? 0}
      clients={stats?.clients ?? 0}
      shopUrl={profile?.shop_slug ? `/boutique/${profile.shop_slug}` : null}
      decisions={proposals}
      top={top}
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
