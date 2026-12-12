-- Maketia : schéma initial.
-- Toutes les tables ont la sécurité par ligne (RLS) activée.
-- Les créateurs ne voient que leurs propres données ; les acheteurs ne voient que leurs accès.
-- Les pages publiques et les webhooks passent par la clé service côté serveur uniquement.

create extension if not exists pgcrypto;

-- Créateurs ------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text,
  whatsapp text,
  -- Numéro Mobile Money où le créateur veut être payé.
  payout_phone text,
  payout_operator text check (payout_operator in ('wave','orange','mtn','moov')),
  telegram_chat_id text,
  telegram_link_code text unique default upper(substr(md5(gen_random_uuid()::text), 1, 8)),
  -- Comment l'argent des ventes est encaissé (voir README, section conformité).
  --   platform    : compte Paystack de la plateforme (réservé au propriétaire pendant le pilote)
  --   own_account : compte Paystack du créateur, clé secrète chiffrée ci-dessous
  --   subaccount  : partage automatique Paystack vers le compte secondaire du créateur
  payment_mode text not null default 'own_account' check (payment_mode in ('platform','own_account','subaccount')),
  paystack_secret_enc text,
  paystack_subaccount_code text,
  is_platform_owner boolean not null default false,
  commission_bps integer not null default 700 check (commission_bps between 0 and 10000),
  created_at timestamptz not null default now()
);

-- Crée le profil à l'inscription.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email) values (new.id, new.email)
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- Produits ---------------------------------------------------------------------
create table public.products (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles(id) on delete cascade,
  type text not null check (type in ('file','course')),
  title text not null,
  slug text not null unique,
  price_xof integer not null check (price_xof >= 100),
  status text not null default 'draft' check (status in ('draft','published','archived')),
  -- Réponses aux cinq questions : audience, problem, result, bonus.
  brief jsonb not null default '{}'::jsonb,
  bump_title text,
  bump_description text,
  bump_price_xof integer check (bump_price_xof is null or bump_price_xof >= 100),
  coaching_offer_url text,
  -- Pilote automatique : coupe seul les variantes perdantes. Le reste attend toujours le OUI du créateur.
  autopilot boolean not null default false,
  download_ttl_hours integer not null default 24 check (download_ttl_hours between 1 and 720),
  download_max integer not null default 5 check (download_max between 1 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.products (creator_id);

create table public.product_files (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  -- true : fichier de l'offre complémentaire (order bump)
  is_bump boolean not null default false,
  storage_path text not null,
  filename text not null,
  size_bytes bigint,
  created_at timestamptz not null default now()
);
create index on public.product_files (product_id);

create table public.course_modules (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  title text not null,
  position integer not null default 0
);
create index on public.course_modules (product_id);

create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  module_id uuid not null references public.course_modules(id) on delete cascade,
  title text not null,
  position integer not null default 0,
  summary text,
  mux_upload_id text,
  mux_asset_id text,
  mux_playback_id text,
  duration_seconds integer,
  video_status text not null default 'waiting' check (video_status in ('waiting','processing','ready','errored')),
  created_at timestamptz not null default now()
);
create index on public.lessons (product_id);
create index on public.lessons (mux_upload_id);
create index on public.lessons (mux_asset_id);

-- Variantes de page de vente (A/B/C) ---------------------------------------------
create table public.page_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  label text not null,
  angle text not null check (angle in ('pain','gain','demo')),
  content jsonb not null,
  status text not null default 'active' check (status in ('active','paused','winner')),
  weight integer not null default 50 check (weight between 0 and 100),
  created_at timestamptz not null default now()
);
create index on public.page_variants (product_id);

-- Codes de réduction (relances) ------------------------------------------------------
create table public.discounts (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  code text not null,
  percent integer not null check (percent between 1 and 90),
  buyer_email text,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now(),
  unique (product_id, code)
);

-- Commandes ----------------------------------------------------------------------------
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  product_id uuid not null references public.products(id) on delete restrict,
  creator_id uuid not null references public.profiles(id) on delete restrict,
  variant_id uuid references public.page_variants(id) on delete set null,
  visitor_id text,
  buyer_email text not null,
  buyer_name text,
  buyer_phone text,
  amount_xof integer not null check (amount_xof >= 0),
  bump_included boolean not null default false,
  discount_id uuid references public.discounts(id) on delete set null,
  status text not null default 'pending' check (status in ('pending','paid','failed','abandoned','refunded')),
  payment_mode text not null,
  channel text,
  source text,
  commission_xof integer,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  recovery_sent_at timestamptz
);
create index on public.orders (product_id, status);
create index on public.orders (creator_id, created_at desc);
create index on public.orders (buyer_email);

-- Accès des acheteurs ----------------------------------------------------------------------
create table public.access_grants (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  buyer_email text not null,
  includes_bump boolean not null default false,
  revoked boolean not null default false,
  created_at timestamptz not null default now(),
  unique (order_id)
);
create index on public.access_grants (buyer_email);

create table public.download_events (
  id bigint generated always as identity primary key,
  grant_id uuid not null references public.access_grants(id) on delete cascade,
  file_id uuid not null references public.product_files(id) on delete cascade,
  ip text,
  created_at timestamptz not null default now()
);
create index on public.download_events (grant_id, file_id);

create table public.lesson_progress (
  grant_id uuid not null references public.access_grants(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  seconds_watched integer not null default 0,
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (grant_id, lesson_id)
);

-- Télémétrie du tunnel -------------------------------------------------------------------------
create table public.events (
  id bigint generated always as identity primary key,
  product_id uuid not null references public.products(id) on delete cascade,
  variant_id uuid references public.page_variants(id) on delete set null,
  visitor_id text not null,
  type text not null check (type in ('view','scroll','cta_click','checkout_start')),
  value integer,
  source text,
  created_at timestamptz not null default now()
);
create index on public.events (product_id, created_at desc);

-- Propositions d'optimisation et alertes ----------------------------------------------------------
create table public.proposals (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  kind text not null,
  message text not null,
  payload jsonb not null default '{}'::jsonb,
  dedupe_key text not null,
  status text not null default 'pending' check (status in ('pending','accepted','rejected','applied','failed')),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create unique index proposals_pending_unique on public.proposals (product_id, dedupe_key) where status = 'pending';

create table public.alerts_log (
  id bigint generated always as identity primary key,
  creator_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null,
  message text not null,
  created_at timestamptz not null default now()
);

-- Sécurité par ligne -----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.product_files enable row level security;
alter table public.course_modules enable row level security;
alter table public.lessons enable row level security;
alter table public.page_variants enable row level security;
alter table public.discounts enable row level security;
alter table public.orders enable row level security;
alter table public.access_grants enable row level security;
alter table public.download_events enable row level security;
alter table public.lesson_progress enable row level security;
alter table public.events enable row level security;
alter table public.proposals enable row level security;
alter table public.alerts_log enable row level security;

create function public.owns_product(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.products where id = p and creator_id = auth.uid());
$$;

create policy "profil : lecture par soi" on public.profiles for select using (id = auth.uid());
-- Les colonnes sensibles (commission, mode de paiement, clé) ne se modifient que côté serveur.
create policy "profil : mise à jour par soi" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
revoke update on public.profiles from authenticated;
grant update (display_name, whatsapp, payout_phone, payout_operator) on public.profiles to authenticated;

create policy "produits : créateur" on public.products for all using (creator_id = auth.uid()) with check (creator_id = auth.uid());
create policy "fichiers : créateur" on public.product_files for all using (public.owns_product(product_id)) with check (public.owns_product(product_id));
create policy "modules : créateur" on public.course_modules for all using (public.owns_product(product_id)) with check (public.owns_product(product_id));
create policy "leçons : créateur" on public.lessons for all using (public.owns_product(product_id)) with check (public.owns_product(product_id));
create policy "variantes : créateur" on public.page_variants for all using (public.owns_product(product_id)) with check (public.owns_product(product_id));
create policy "réductions : créateur" on public.discounts for select using (public.owns_product(product_id));
create policy "commandes : créateur" on public.orders for select using (creator_id = auth.uid());
create policy "événements : créateur" on public.events for select using (public.owns_product(product_id));
create policy "propositions : créateur" on public.proposals for select using (creator_id = auth.uid());
create policy "alertes : créateur" on public.alerts_log for select using (creator_id = auth.uid());

-- Acheteurs : uniquement leurs propres accès, identifiés par l'e-mail vérifié de leur session.
create policy "accès : acheteur" on public.access_grants for select
  using (not revoked and lower(buyer_email) = lower(auth.jwt() ->> 'email'));
create policy "accès : créateur" on public.access_grants for select using (public.owns_product(product_id));
create policy "progression : acheteur" on public.lesson_progress for select using (
  exists (select 1 from public.access_grants g where g.id = grant_id and lower(g.buyer_email) = lower(auth.jwt() ->> 'email'))
);

-- Stockage : fichiers des produits, privés. Lecture uniquement par liens signés générés côté serveur.
insert into storage.buckets (id, name, public) values ('product-files', 'product-files', false)
on conflict (id) do nothing;

create policy "stockage : le créateur dépose dans son dossier" on storage.objects for insert to authenticated
  with check (bucket_id = 'product-files' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "stockage : le créateur voit son dossier" on storage.objects for select to authenticated
  using (bucket_id = 'product-files' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "stockage : le créateur supprime dans son dossier" on storage.objects for delete to authenticated
  using (bucket_id = 'product-files' and (storage.foldername(name))[1] = auth.uid()::text);
