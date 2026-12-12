-- Maketia : encaissement sans technique pour les créateurs.
-- Le créateur donne seulement son nom et son numéro Mobile Money.
--   subaccount : Paystack (agréé) encaisse et verse lui-même la part du créateur sur son numéro. Mode par défaut.
--   platform   : la plateforme encaisse puis reverse par Wave. Réservé au propriétaire, ou à un cadre légal validé
--                (agrément BCEAO ou partenariat avec un établissement agréé), via ALLOW_THIRD_PARTY_COLLECTION.

alter table public.profiles alter column payment_mode set default 'subaccount';
alter table public.profiles add column if not exists payout_name text;
alter table public.profiles add column if not exists payout_status text not null default 'missing'
  check (payout_status in ('missing','pending','active','error'));
alter table public.profiles add column if not exists payout_error text;

grant update (payout_name) on public.profiles to authenticated;

create table public.payouts (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles(id) on delete restrict,
  amount_xof integer not null check (amount_xof > 0),
  mobile text not null,
  operator text not null,
  status text not null default 'queued' check (status in ('queued','processing','succeeded','failed','manual')),
  provider_ref text,
  fee_xof integer,
  error text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index on public.payouts (creator_id, created_at desc);

alter table public.orders add column if not exists payout_id uuid references public.payouts(id) on delete set null;
create index on public.orders (payout_id);

alter table public.payouts enable row level security;
create policy "versements : créateur" on public.payouts for select using (creator_id = auth.uid());
