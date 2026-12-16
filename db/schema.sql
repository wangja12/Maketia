-- Maketia : schéma de la base Neon (Postgres).
-- Ce fichier est rejoué à chaque déploiement : chaque instruction doit pouvoir s'exécuter plusieurs fois.
-- Les instructions sont séparées par une ligne qui ne contient que « ; ».
-- Il n'y a pas de sécurité par ligne : l'application filtre elle-même chaque requête sur la personne connectée.

create extension if not exists pgcrypto
;
-- Comptes (créateurs et acheteurs qui se connectent) ----------------------------------------------
create table if not exists profiles (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  display_name text,
  whatsapp text,
  payout_name text,
  payout_phone text,
  payout_operator text check (payout_operator in ('wave','orange','mtn','moov')),
  -- missing : pas encore de numéro ; pending : numéro enregistré, versement automatique pas encore ouvert ;
  -- active : prêt à encaisser ; error : la création du versement automatique a échoué.
  payout_status text not null default 'missing' check (payout_status in ('missing','pending','active','error')),
  payout_error text,
  telegram_chat_id text,
  telegram_link_code text unique default upper(substr(md5(gen_random_uuid()::text), 1, 8)),
  -- Comment l'argent des ventes est encaissé (voir README, section conformité).
  --   platform    : compte Paystack de la plateforme (propriétaire, ou cadre légal validé)
  --   own_account : compte Paystack du créateur, clé secrète chiffrée ci-dessous
  --   subaccount  : Paystack verse lui-même la part du créateur sur son numéro
  payment_mode text not null default 'subaccount' check (payment_mode in ('platform','own_account','subaccount')),
  paystack_secret_enc text,
  paystack_subaccount_code text,
  is_platform_owner boolean not null default false,
  commission_bps integer not null default 700 check (commission_bps between 0 and 10000),
  created_at timestamptz not null default now()
)
;
-- Liens de connexion envoyés par e-mail (on ne garde que l'empreinte du jeton) ---------------------
create table if not exists login_tokens (
  token_hash text primary key,
  email text not null,
  next_path text not null default '/tableau-de-bord',
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
)
;
create index if not exists login_tokens_email_idx on login_tokens (email, created_at desc)
;
-- Produits ------------------------------------------------------------------------------------------
create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references profiles(id) on delete cascade,
  type text not null check (type in ('file','course')),
  title text not null,
  slug text not null unique,
  price_xof integer not null check (price_xof >= 100),
  status text not null default 'draft' check (status in ('draft','published','archived')),
  brief jsonb not null default '{}'::jsonb,
  bump_title text,
  bump_description text,
  bump_price_xof integer check (bump_price_xof is null or bump_price_xof >= 100),
  coaching_offer_url text,
  autopilot boolean not null default false,
  download_ttl_hours integer not null default 24 check (download_ttl_hours between 1 and 720),
  download_max integer not null default 5 check (download_max between 1 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
)
;
create index if not exists products_creator_idx on products (creator_id)
;
create table if not exists product_files (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  is_bump boolean not null default false,
  -- Chemin du fichier dans le stockage privé Vercel Blob.
  storage_path text not null,
  filename text not null,
  size_bytes bigint,
  created_at timestamptz not null default now()
)
;
create index if not exists product_files_product_idx on product_files (product_id)
;
-- Logiciels et archives : empreinte SHA-256 et résultat de la vérification (ok, unchecked, blocked, mismatch).
alter table product_files add column if not exists sha256 text
;
alter table product_files add column if not exists scan_status text
;
-- Antivirus : dernière analyse réussie, détail (nom du virus ou erreur), dernier essai.
alter table product_files add column if not exists scanned_at timestamptz
;
alter table product_files add column if not exists scan_detail text
;
alter table product_files add column if not exists scan_attempt_at timestamptz
;
-- Logiciel : le créateur a certifié en avoir le droit et qu'il ne contient rien de malveillant.
alter table product_files add column if not exists certified_at timestamptz
;
create table if not exists course_modules (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  title text not null,
  position integer not null default 0
)
;
create index if not exists course_modules_product_idx on course_modules (product_id)
;
create table if not exists lessons (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  module_id uuid not null references course_modules(id) on delete cascade,
  title text not null,
  position integer not null default 0,
  summary text,
  mux_upload_id text,
  mux_asset_id text,
  mux_playback_id text,
  duration_seconds integer,
  video_status text not null default 'waiting' check (video_status in ('waiting','processing','ready','errored')),
  created_at timestamptz not null default now()
)
;
create index if not exists lessons_product_idx on lessons (product_id)
;
create index if not exists lessons_upload_idx on lessons (mux_upload_id)
;
create index if not exists lessons_asset_idx on lessons (mux_asset_id)
;
-- Variantes de page de vente (A/B/C) ------------------------------------------------------------------
create table if not exists page_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  label text not null,
  angle text not null check (angle in ('pain','gain','demo','proof','objection','local')),
  content jsonb not null,
  status text not null default 'active' check (status in ('active','paused','winner')),
  weight integer not null default 50 check (weight between 0 and 100),
  created_at timestamptz not null default now()
)
;
create index if not exists page_variants_product_idx on page_variants (product_id)
;
create table if not exists discounts (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  code text not null,
  percent integer not null check (percent between 1 and 90),
  buyer_email text,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now(),
  unique (product_id, code)
)
;
-- Versements aux créateurs ------------------------------------------------------------------------------
create table if not exists payouts (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references profiles(id) on delete restrict,
  amount_xof integer not null check (amount_xof > 0),
  mobile text not null,
  operator text not null,
  status text not null default 'queued' check (status in ('queued','processing','succeeded','failed','manual')),
  provider_ref text,
  fee_xof integer,
  error text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
)
;
create index if not exists payouts_creator_idx on payouts (creator_id, created_at desc)
;
-- Commandes ----------------------------------------------------------------------------------------------
create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  product_id uuid not null references products(id) on delete restrict,
  creator_id uuid not null references profiles(id) on delete restrict,
  variant_id uuid references page_variants(id) on delete set null,
  visitor_id text,
  buyer_email text not null,
  buyer_name text,
  buyer_phone text,
  amount_xof integer not null check (amount_xof >= 0),
  bump_included boolean not null default false,
  discount_id uuid references discounts(id) on delete set null,
  status text not null default 'pending' check (status in ('pending','paid','failed','abandoned','refunded')),
  payment_mode text not null,
  channel text,
  source text,
  commission_xof integer,
  payout_id uuid references payouts(id) on delete set null,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  recovery_sent_at timestamptz
)
;
create index if not exists orders_product_status_idx on orders (product_id, status)
;
create index if not exists orders_creator_idx on orders (creator_id, created_at desc)
;
create index if not exists orders_buyer_idx on orders (lower(buyer_email))
;
create index if not exists orders_payout_idx on orders (payout_id)
;
-- Accès des acheteurs ---------------------------------------------------------------------------------------
create table if not exists access_grants (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references orders(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  buyer_email text not null,
  includes_bump boolean not null default false,
  revoked boolean not null default false,
  created_at timestamptz not null default now()
)
;
create index if not exists access_grants_buyer_idx on access_grants (lower(buyer_email))
;
create table if not exists download_events (
  id bigint generated always as identity primary key,
  grant_id uuid not null references access_grants(id) on delete cascade,
  file_id uuid not null references product_files(id) on delete cascade,
  ip text,
  created_at timestamptz not null default now()
)
;
create index if not exists download_events_idx on download_events (grant_id, file_id)
;
create table if not exists lesson_progress (
  grant_id uuid not null references access_grants(id) on delete cascade,
  lesson_id uuid not null references lessons(id) on delete cascade,
  seconds_watched integer not null default 0,
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (grant_id, lesson_id)
)
;
-- Télémétrie du tunnel ------------------------------------------------------------------------------------------
create table if not exists events (
  id bigint generated always as identity primary key,
  product_id uuid not null references products(id) on delete cascade,
  variant_id uuid references page_variants(id) on delete set null,
  visitor_id text not null,
  type text not null check (type in ('view','scroll','cta_click','checkout_start')),
  value integer,
  source text,
  created_at timestamptz not null default now()
)
;
create index if not exists events_product_idx on events (product_id, created_at desc)
;
-- Propositions d'optimisation et alertes -------------------------------------------------------------------------
create table if not exists proposals (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references profiles(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  kind text not null,
  message text not null,
  payload jsonb not null default '{}'::jsonb,
  dedupe_key text not null,
  status text not null default 'pending' check (status in ('pending','accepted','rejected','applied','failed')),
  created_at timestamptz not null default now(),
  decided_at timestamptz
)
;
create unique index if not exists proposals_pending_unique on proposals (product_id, dedupe_key) where status = 'pending'
;
create table if not exists alerts_log (
  id bigint generated always as identity primary key,
  creator_id uuid not null references profiles(id) on delete cascade,
  kind text not null,
  message text not null,
  created_at timestamptz not null default now()
)
;
-- Prestataire de paiement de chaque commande (paystack ou geniuspay) et sa référence chez lui --------------
alter table orders add column if not exists payment_provider text not null default 'paystack'
;
alter table orders add column if not exists provider_ref text
;
create index if not exists orders_provider_ref_idx on orders (provider_ref)
;
-- Pages par modèle : six angles, design de chaque page (modèle, thème, sections), offres proposées par l'IA ------
alter table page_variants drop constraint if exists page_variants_angle_check
;
alter table page_variants add constraint page_variants_angle_check check (angle in ('pain','gain','demo','proof','objection','local'))
;
alter table page_variants add column if not exists design jsonb
;
alter table products add column if not exists upsell_title text
;
alter table products add column if not exists upsell_description text
;
alter table products add column if not exists upsell_price_xof integer
;
alter table products add column if not exists offer_pain text
;
-- Limite d'envois par adresse IP (antispam des formulaires) -------------------------------------
create table if not exists rate_events (
  id bigint generated always as identity primary key,
  bucket text not null,
  key_hash text not null,
  created_at timestamptz not null default now()
)
;
create index if not exists rate_events_lookup_idx on rate_events (bucket, key_hash, created_at)
;
-- Offre après paiement (upsell) : commande liée à la commande d'origine --------------------------
alter table products add column if not exists upsell_product_id uuid references products(id) on delete set null
;
alter table orders add column if not exists kind text not null default 'main'
;
alter table orders drop constraint if exists orders_kind_check
;
alter table orders add constraint orders_kind_check check (kind in ('main','upsell'))
;
alter table orders add column if not exists parent_order_id uuid references orders(id) on delete set null
;
-- false : l'offre est un service livré par le créateur (pas d'accès automatique à un produit)
alter table orders add column if not exists delivers_access boolean not null default true
;
create index if not exists orders_parent_idx on orders (parent_order_id)
;
-- Accès IA (serveur MCP) : clés personnelles des créateurs. Seule l'empreinte SHA-256 de la clé est gardée. ----
create table if not exists api_tokens (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references profiles(id) on delete cascade,
  name text not null,
  token_hash text not null unique,
  hint text not null,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz
)
;
create index if not exists api_tokens_creator_idx on api_tokens (creator_id)
;
-- Page en code libre (HTML écrit par l'IA du créateur), affichée dans un cadre isolé ------------------------
alter table page_variants add column if not exists custom_html text
;
alter table page_variants add column if not exists created_by text not null default 'maketia'
;
-- Espace acheteur : codes à usage unique envoyés à l'adresse utilisée lors de l'achat -----------------------
create table if not exists buyer_codes (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  code_hash text not null,
  attempts integer not null default 0,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
)
;
create index if not exists buyer_codes_email_idx on buyer_codes (email, created_at)
;
-- Sous-titres importés par le créateur, une piste par langue et par leçon (hébergée par Mux) ---------------
create table if not exists lesson_subtitles (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references lessons(id) on delete cascade,
  language_code text not null,
  storage_path text not null,
  mux_track_id text,
  status text not null default 'preparing' check (status in ('preparing','ready','errored')),
  created_at timestamptz not null default now(),
  unique (lesson_id, language_code)
)
;
-- Extrait gratuit d'un produit (téléchargeable par tout visiteur de la page publiée) -----------------------
alter table products add column if not exists sample_path text
;
alter table products add column if not exists sample_filename text
;
alter table products add column if not exists sample_size bigint
;
-- Avis d'acheteurs vérifiés : un avis par commande payée, écrit depuis l'espace acheteur ----------------------
create table if not exists reviews (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references orders(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  body text not null check (char_length(body) between 1 and 800),
  display_name text not null check (char_length(display_name) between 1 and 60),
  -- published : visible sur la page ; hidden : masqué par le créateur (il reste compté dans son tableau de bord).
  status text not null default 'published' check (status in ('published','hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
)
;
create index if not exists reviews_product_idx on reviews (product_id, status, created_at desc)
;
-- Affiliation, offres Maketia et offre de départ (14 déc. 2026) ------------------------------------------------
-- Catégorie du produit : sert au catalogue d'affiliation et à ne jamais proposer un produit concurrent.
alter table products add column if not exists category text
;
-- Affiliation ouverte quand affiliate_bps n'est pas nul (part de l'affilié, en points de base).
alter table products add column if not exists affiliate_bps integer
;
alter table products drop constraint if exists products_affiliate_bps_check
;
alter table products add constraint products_affiliate_bps_check check (affiliate_bps is null or affiliate_bps between 500 and 8000)
;
-- Une baisse de part ne s'applique qu'après un préavis : nouvelle part et date d'effet.
alter table products add column if not exists affiliate_bps_next integer
;
alter table products add column if not exists affiliate_bps_next_at timestamptz
;
-- Fin de l'affiliation (préavis quand le créateur la ferme alors que des affiliés ont un lien).
alter table products add column if not exists affiliate_ends_at timestamptz
;
-- Produit masqué du catalogue : seuls les affiliés invités par le lien du créateur le voient.
alter table products add column if not exists affiliate_private boolean not null default false
;
alter table products add column if not exists affiliate_invite text
;
alter table products add column if not exists affiliate_notes text
;
-- Produit de Maketia proposé aux acheteurs des autres créateurs (seulement pour le propriétaire de la plateforme).
alter table products add column if not exists maketia_offer boolean not null default false
;
-- Le créateur accepte que Maketia propose une offre après l'achat sur sa page (il touche une part).
alter table products add column if not exists accepts_maketia_offer boolean not null default true
;
-- Offre au visiteur qui part sans acheter : aucune, un autre produit du créateur, ou une offre Maketia.
alter table products add column if not exists exit_offer text not null default 'none'
;
alter table products drop constraint if exists products_exit_offer_check
;
alter table products add constraint products_exit_offer_check check (exit_offer in ('none','own','maketia'))
;
alter table products add column if not exists exit_product_id uuid references products(id) on delete set null
;
create table if not exists affiliate_links (
  id uuid primary key default gen_random_uuid(),
  affiliate_id uuid not null references profiles(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  code text not null unique,
  -- Part personnelle accordée par le créateur à cet affilié (partenariat) ; sinon la part du produit.
  bps_override integer check (bps_override is null or bps_override between 500 and 8000),
  -- source 'affiliate' : lien pris par un affilié ; 'referral' : lien du créateur vers une offre Maketia.
  source text not null default 'affiliate' check (source in ('affiliate','referral')),
  blocked boolean not null default false,
  clicks integer not null default 0,
  created_at timestamptz not null default now(),
  unique (affiliate_id, product_id)
)
;
create index if not exists affiliate_links_product_idx on affiliate_links (product_id)
;
alter table orders add column if not exists affiliate_link_id uuid references affiliate_links(id) on delete set null
;
alter table orders add column if not exists affiliate_bps integer
;
-- Créateur qui a amené l'acheteur vers une offre Maketia après son achat.
alter table orders add column if not exists referrer_id uuid references profiles(id) on delete set null
;
alter table orders add column if not exists referral_bps integer
;
alter table orders drop constraint if exists orders_kind_check
;
alter table orders add constraint orders_kind_check check (kind in ('main','upsell','maketia'))
;
create index if not exists orders_affiliate_idx on orders (affiliate_link_id) where affiliate_link_id is not null
;
-- Commissions dues : à l'affilié, ou au créateur qui a amené l'acheteur vers une offre Maketia.
-- payer 'platform' : l'argent est passé par Maketia, Maketia la verse ; 'creator' : le créateur a encaissé, il la verse lui-même.
create table if not exists commissions (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  beneficiary_id uuid not null references profiles(id) on delete restrict,
  kind text not null check (kind in ('affiliate','referral')),
  base_xof integer not null check (base_xof >= 0),
  bps integer not null check (bps between 0 and 10000),
  amount_xof integer not null check (amount_xof >= 0),
  payer text not null check (payer in ('platform','creator')),
  status text not null default 'pending' check (status in ('pending','paid','cancelled')),
  available_at timestamptz not null,
  payout_id uuid references payouts(id) on delete set null,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  unique (order_id, kind)
)
;
create index if not exists commissions_beneficiary_idx on commissions (beneficiary_id, status)
;
-- Suivi publicitaire (14 déc. 2026) : pixels du créateur sur ses pages, jetons d'envoi côté serveur chiffrés. -------
alter table profiles add column if not exists meta_pixel_id text
;
alter table profiles add column if not exists meta_capi_token_enc text
;
alter table profiles add column if not exists tiktok_pixel_id text
;
alter table profiles add column if not exists tiktok_token_enc text
;
alter table profiles add column if not exists google_tag_id text
;
alter table profiles add column if not exists google_ads_conversion text
;
-- Contexte publicitaire de la commande (cookies des régies, adresse IP, navigateur), gardé seulement avec l'accord du visiteur.
-- Effacé une fois les conversions envoyées.
alter table orders add column if not exists ad_context jsonb
;
alter table orders add column if not exists ads_sent_at timestamptz
;
-- Codes promo du créateur (plusieurs utilisations), à côté des codes de relance (une seule personne, une fois). -----
alter table discounts add column if not exists kind text not null default 'recovery'
;
alter table discounts drop constraint if exists discounts_kind_check
;
alter table discounts add constraint discounts_kind_check check (kind in ('recovery','promo'))
;
alter table discounts add column if not exists max_uses integer check (max_uses is null or max_uses > 0)
;
alter table discounts add column if not exists uses integer not null default 0
;
alter table discounts alter column expires_at drop not null
;
-- Page boutique du créateur : /boutique/<adresse>
alter table profiles add column if not exists shop_slug text
;
create unique index if not exists profiles_shop_slug_idx on profiles (shop_slug) where shop_slug is not null
;
alter table profiles add column if not exists shop_intro text
;
-- Filigrane au nom de l'acheteur sur les PDF téléchargés (choix du créateur). -----------------------------------
alter table products add column if not exists pdf_watermark boolean not null default false
;
-- Accès progressif aux formations : un module s'ouvre N jours après l'achat. ------------------------------------
alter table course_modules add column if not exists unlock_after_days integer not null default 0
;
alter table course_modules drop constraint if exists course_modules_unlock_check
;
alter table course_modules add constraint course_modules_unlock_check check (unlock_after_days between 0 and 365)
;
-- Packs : un produit qui donne aussi accès à d'autres produits du même créateur. -----------------------------------
create table if not exists bundle_items (
  bundle_id uuid not null references products(id) on delete cascade,
  item_id uuid not null references products(id) on delete cascade,
  position integer not null default 0,
  primary key (bundle_id, item_id),
  check (bundle_id <> item_id)
)
;
-- Une commande de pack ouvre un accès par produit inclus.
alter table access_grants drop constraint if exists access_grants_order_id_key
;
create unique index if not exists access_grants_order_product_idx on access_grants (order_id, product_id)
;
-- Signalements d'acheteurs sur un fichier (virus, faux logiciel, ne s'installe pas…).
create table if not exists file_reports (
  id uuid primary key default gen_random_uuid(),
  file_id uuid not null references product_files(id) on delete cascade,
  order_id uuid not null references orders(id) on delete cascade,
  reason text not null check (reason in ('virus','faux','installation','autre')),
  message text,
  created_at timestamptz not null default now(),
  unique (file_id, order_id)
)
;
-- Livre personnalisé : champ demandé à l'acheteur au paiement (ex. prénom de l'enfant), écrit dans les PDF.
alter table products add column if not exists personalization jsonb
;
alter table orders add column if not exists personalization text
;
-- Création automatique après paiement, avec la clé IA du créateur (visite vidéo depuis un plan, image…).
alter table products add column if not exists creation jsonb
;
alter table products add column if not exists creation_key_enc text
;
alter table orders add column if not exists creation_input_path text
;
alter table orders add column if not exists creation_input_name text
;
create table if not exists creation_jobs (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references orders(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  status text not null default 'queued' check (status in ('queued','running','done','failed','delivered')),
  step text not null default 'plan',
  state jsonb not null default '{}'::jsonb,
  attempts integer not null default 0,
  error text,
  locked_until timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  finished_at timestamptz
)
;
create index if not exists creation_jobs_status_idx on creation_jobs (status, updated_at)
;
create table if not exists creation_files (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references creation_jobs(id) on delete cascade,
  storage_path text not null,
  filename text not null,
  mime text not null,
  size_bytes bigint,
  position integer not null default 0,
  created_at timestamptz not null default now()
)
;
create index if not exists creation_files_job_idx on creation_files (job_id, position)
;
-- Outils de vente repris de Chariow : prix promo daté, message après achat, questions au paiement, bannière,
-- limite de ventes, produit masqué, nombre de ventes affiché, liens de campagne, messages automatiques.
alter table products add column if not exists sale_price_xof integer
;
alter table products add column if not exists sale_ends_at timestamptz
;
alter table products add column if not exists sale_renew_days integer
;
alter table products add column if not exists after_purchase text
;
alter table products add column if not exists checkout_fields jsonb
;
alter table products add column if not exists banner jsonb
;
alter table products add column if not exists sales_limit integer
;
alter table products add column if not exists unlisted boolean not null default false
;
alter table products add column if not exists sales_count_display text not null default 'hidden'
;
alter table orders add column if not exists answers jsonb
;
create table if not exists campaigns (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  name text not null,
  code text not null,
  created_at timestamptz not null default now(),
  unique (product_id, code)
)
;
create table if not exists automations (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  trigger text not null check (trigger in ('paid','abandoned','failed')),
  delay_hours integer not null default 24,
  subject text not null,
  body text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
)
;
create table if not exists automation_sends (
  automation_id uuid not null references automations(id) on delete cascade,
  order_id uuid not null references orders(id) on delete cascade,
  sent_at timestamptz not null default now(),
  primary key (automation_id, order_id)
)
;
-- Connexion par e-mail et mot de passe. Un compte créé avec un mot de passe n'a pas encore prouvé son adresse :
-- la première connexion vérifiée (Google ou lien par e-mail) efface ce mot de passe et marque l'adresse comme vérifiée.
alter table profiles add column if not exists password_hash text
;
alter table profiles add column if not exists email_verified boolean not null default true
;
-- Coût de l'IA de Maketia (Gemini) : une ligne par action d'un créateur (écrire des pages, réécrire un bloc...).
-- Sert à plafonner les comptes sans vente et à connaître le coût réel par page.
create table if not exists ai_usage (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references profiles(id) on delete cascade,
  kind text not null,
  calls integer not null default 0,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  ok boolean not null default true,
  created_at timestamptz not null default now()
)
;
create index if not exists ai_usage_creator_idx on ai_usage (creator_id, created_at desc)
;
-- Journal d'accès : l'appareil de chaque téléchargement, preuve en cas de litige.
alter table download_events add column if not exists user_agent text
;
-- Relevés de revenus vérifiables : figés au moment où le créateur les demande, à partir des seules ventes payées.
create table if not exists revenue_statements (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references profiles(id) on delete cascade,
  code text not null unique,
  period_start date not null,
  period_end date not null,
  sales integer not null,
  gross_xof integer not null,
  commission_xof integer not null,
  affiliates_xof integer not null,
  earned_xof integer not null,
  net_xof integer not null,
  created_at timestamptz not null default now()
)
;
create index if not exists revenue_statements_creator_idx on revenue_statements (creator_id, created_at desc)
;
-- Vérification d'identité légère des vendeurs : pièce d'identité au nom du compte Mobile Money, demandée avant le
-- premier versement seulement (pas à l'inscription). Le fichier reste privé et n'est vu que par Maketia.
alter table profiles add column if not exists kyc_status text not null default 'none'
;
alter table profiles add column if not exists kyc_doc_path text
;
alter table profiles add column if not exists kyc_submitted_at timestamptz
;
alter table profiles add column if not exists kyc_note text
;
-- Clés d'accès (passkeys) : la clé publique seulement ; la clé privée ne quitte jamais le téléphone.
create table if not exists passkeys (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles(id) on delete cascade,
  credential_id text not null unique,
  public_key text not null,
  sign_count bigint not null default 0,
  name text,
  created_at timestamptz not null default now(),
  last_used_at timestamptz
)
;
create index if not exists passkeys_profile_idx on passkeys (profile_id)
;
-- Plus tard (rapport 2027) : assistant IA sur la page de vente, tuteur IA d'une formation (clé Gemini du créateur),
-- vitrine entre boutiques (sur accord du créateur) et mention des textes écrits avec l'IA.
alter table products add column if not exists ai_seller boolean not null default false
;
alter table products add column if not exists tutor boolean not null default false
;
alter table profiles add column if not exists in_directory boolean not null default false
;
alter table page_variants add column if not exists ai_written boolean not null default false
;
-- Pays de l'acheteur (d'après l'indicatif de son numéro) : prépare une éventuelle collecte de TVA par pays.
alter table orders add column if not exists buyer_country text
;
-- Alertes WhatsApp automatiques (API WhatsApp Business de Meta, payante au message) : sur accord du créateur.
alter table profiles add column if not exists whatsapp_alerts boolean not null default false
;
-- Photo de profil : celle du compte Google (reprise à chaque connexion Google), ou celle que la personne envoie.
alter table profiles add column if not exists google_picture_url text
;
alter table profiles add column if not exists avatar_path text
;
alter table profiles add column if not exists avatar_updated_at timestamptz
;
-- Relances WhatsApp des acheteurs (OpenWA, numéro relié par le créateur) : seulement avec l'accord de l'acheteur.
alter table orders add column if not exists wa_optin boolean not null default false
;
alter table profiles add column if not exists wa_session_id text
;
alter table profiles add column if not exists wa_status text
;
alter table profiles add column if not exists wa_phone text
;
alter table profiles add column if not exists wa_connected_at timestamptz
;
alter table profiles add column if not exists wa_followups boolean not null default false
;
create table if not exists wa_optouts (
  creator_id uuid not null references profiles(id) on delete cascade,
  phone text not null,
  created_at timestamptz not null default now(),
  primary key (creator_id, phone)
)
;
create table if not exists wa_queue (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references profiles(id) on delete cascade,
  order_id uuid references orders(id) on delete cascade,
  phone text not null,
  kind text not null check (kind in ('abandoned', 'failed', 'thanks')),
  body text not null,
  status text not null default 'queued' check (status in ('queued', 'sent', 'skipped', 'failed')),
  note text,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  unique (order_id, kind)
)
;
create index if not exists wa_queue_pending on wa_queue (status, created_at)
;
create index if not exists wa_queue_sent on wa_queue (creator_id, phone, sent_at)
;
-- Réglages de la plateforme gardés chiffrés en base (ex. la passerelle OpenWA reliée par la commande d'installation).
create table if not exists platform_settings (
  key text primary key,
  value_enc text not null,
  updated_at timestamptz not null default now()
)
;
create table if not exists openwa_pairings (
  code_hash text primary key,
  created_by uuid references profiles(id) on delete set null,
  expires_at timestamptz not null,
  used_at timestamptz
)
;
-- Une session OpenWA appartient à un seul créateur, et un numéro relié et actif à un seul compte.
create unique index if not exists profiles_wa_session_unique on profiles (wa_session_id) where wa_session_id is not null
;
create unique index if not exists profiles_wa_phone_ready on profiles (wa_phone) where wa_status = 'ready' and wa_phone is not null
;
-- Frais d'encaissement retirés de la part du créateur (ventes encaissées par Maketia). Null pour les ventes d'avant.
alter table orders add column if not exists payment_fee_xof integer
;
alter table revenue_statements add column if not exists fees_xof integer not null default 0
;
-- Commission passée de 7 % à 10 % le 15/12/2026, frais de paiement payés par Maketia. Appliqué une seule fois.
alter table profiles alter column commission_bps set default 1000
;
do $$
begin
  if not exists (select 1 from platform_settings where key = 'migration_commission_10') then
    update profiles set commission_bps = 1000 where commission_bps = 700;
    insert into platform_settings (key, value_enc) values ('migration_commission_10', 'fait');
  end if;
end $$
;
-- Code promo réservé dès le début du paiement (compteur atomique), rendu si le paiement échoue ou est abandonné.
alter table orders add column if not exists discount_reserved boolean not null default false
;
-- Révocation des sessions côté serveur (changement de mot de passe, « me déconnecter partout »).
alter table profiles add column if not exists session_epoch integer not null default 0
;
-- Journal de sécurité : échecs de connexion, accès refusés aux pages réservées, décisions sensibles. Sans secret
-- ni donnée personnelle en clair. Les lignes ne sont jamais modifiées ; purge après 180 jours.
create table if not exists security_events (
  id bigserial primary key,
  kind text not null,
  actor_id uuid,
  detail jsonb,
  created_at timestamptz not null default now()
)
;
create index if not exists security_events_kind_time on security_events (kind, created_at)
;
