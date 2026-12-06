-- ARCHIVAL SCHEMA SNAPSHOT — Wholesale Market Worldwide
-- Reconstructed from the live Supabase database on 2026-12-06.
-- This is NOT one of the original historical migrations.
-- It records table structure, constraints, indexes, and RLS enablement.
-- It intentionally contains no user data, secrets, or credentials.
-- Review before using on a fresh project. Auth/storage dependencies must exist.
-- Function bodies, triggers, policies, grants, storage bucket configuration and
-- Edge Functions are not recreated by this file; see ../recovery/README.md.

create schema if not exists private;

create table private.api_rate_limits (
  rate_key text not null,
  window_started_at timestamptz not null,
  attempts int4 not null default 0,
  updated_at timestamptz not null default now()
);
create table private.marketplace_bootstrap_state (
  singleton bool not null default true,
  claimed_user_id uuid,
  claimed_at timestamptz
);
create table private.password_recovery_challenges (
  id uuid not null default gen_random_uuid(),
  user_id uuid not null,
  code_hash text not null,
  expires_at timestamptz not null,
  attempts int4 not null default 0,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);
create table private.telegram_accounts (
  user_id uuid not null,
  telegram_id text not null,
  telegram_username text,
  linked_at timestamptz not null default now()
);
create table private.telegram_link_challenges (
  id uuid not null default gen_random_uuid(),
  user_id uuid not null,
  token_hash text not null,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);
create table private.user_roles (
  user_id uuid not null,
  role text not null default 'customer'::text,
  permissions text[] not null default '{}'::text[],
  created_at timestamptz not null default now()
);

create table public.catalog_categories (
  id text not null,
  data jsonb not null,
  sort_order int4 not null default 0,
  is_active bool not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.catalog_products (
  id text not null,
  category_id text,
  data jsonb not null,
  sort_order int4 not null default 0,
  is_active bool not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.deposits (
  id uuid not null default gen_random_uuid(),
  user_id uuid not null,
  amount numeric not null,
  currency text not null default 'USD'::text,
  payment_method text not null,
  payment_reference text,
  proof_path text,
  status text not null default 'pending'::text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  request_key uuid
);
create table public.marketplace_settings (
  key text not null,
  value jsonb not null,
  updated_by uuid,
  updated_at timestamptz not null default now()
);
create table public.orders (
  id uuid not null default gen_random_uuid(),
  user_id uuid not null,
  items jsonb not null default '[]'::jsonb,
  subtotal numeric not null,
  total numeric not null,
  currency text not null default 'USD'::text,
  status text not null default 'pending'::text,
  delivery_data jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.profiles (
  id uuid not null,
  username text,
  telegram_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  display_name text,
  referral_code text
);
create table public.support_messages (
  id uuid not null default gen_random_uuid(),
  thread_id uuid not null,
  sender_id uuid not null,
  body text not null default ''::text,
  attachment_path text,
  created_at timestamptz not null default now()
);
create table public.support_threads (
  id uuid not null default gen_random_uuid(),
  user_id uuid not null,
  subject text,
  status text not null default 'open'::text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.wallet_accounts (
  user_id uuid not null,
  balance numeric not null default 0,
  updated_at timestamptz not null default now()
);
create table public.wallet_transactions (
  id uuid not null default gen_random_uuid(),
  user_id uuid not null,
  amount numeric not null,
  transaction_type text not null,
  status text not null default 'pending'::text,
  reference text,
  description text,
  created_at timestamptz not null default now()
);
create table public.withdrawals (
  id uuid not null default gen_random_uuid(),
  user_id uuid not null,
  amount numeric not null,
  currency text not null default 'USD'::text,
  payment_method text not null,
  destination text not null,
  status text not null default 'pending'::text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  request_key uuid
);

-- Constraints (exact definitions read from the live database)
alter table private.api_rate_limits add constraint api_rate_limits_pkey primary key (rate_key);
alter table private.marketplace_bootstrap_state add constraint marketplace_bootstrap_state_claimed_user_id_fkey foreign key (claimed_user_id) references auth.users(id);
alter table private.marketplace_bootstrap_state add constraint marketplace_bootstrap_state_pkey primary key (singleton);
alter table private.marketplace_bootstrap_state add constraint marketplace_bootstrap_state_singleton_check check (singleton);
alter table private.password_recovery_challenges add constraint password_recovery_challenges_attempts_check check (attempts >= 0 and attempts <= 10);
alter table private.password_recovery_challenges add constraint password_recovery_challenges_pkey primary key (id);
alter table private.password_recovery_challenges add constraint password_recovery_challenges_user_id_fkey foreign key (user_id) references auth.users(id) on delete cascade;
alter table private.telegram_accounts add constraint telegram_accounts_pkey primary key (user_id);
alter table private.telegram_accounts add constraint telegram_accounts_telegram_id_key unique (telegram_id);
alter table private.telegram_accounts add constraint telegram_accounts_user_id_fkey foreign key (user_id) references auth.users(id) on delete cascade;
alter table private.telegram_link_challenges add constraint telegram_link_challenges_pkey primary key (id);
alter table private.telegram_link_challenges add constraint telegram_link_challenges_token_hash_key unique (token_hash);
alter table private.telegram_link_challenges add constraint telegram_link_challenges_user_id_fkey foreign key (user_id) references auth.users(id) on delete cascade;
alter table private.user_roles add constraint user_roles_pkey primary key (user_id);
alter table private.user_roles add constraint user_roles_role_check check (role = any (array['owner','admin','staff','reseller','customer']::text[]));
alter table private.user_roles add constraint user_roles_user_id_fkey foreign key (user_id) references auth.users(id) on delete cascade;
alter table public.catalog_categories add constraint catalog_categories_pkey primary key (id);
alter table public.catalog_products add constraint catalog_products_pkey primary key (id);
alter table public.deposits add constraint deposits_amount_check check (amount > 0);
alter table public.deposits add constraint deposits_pkey primary key (id);
alter table public.deposits add constraint deposits_reviewed_by_fkey foreign key (reviewed_by) references auth.users(id);
alter table public.deposits add constraint deposits_status_check check (status = any (array['pending','under_review','approved','rejected','cancelled']::text[]));
alter table public.deposits add constraint deposits_user_id_fkey foreign key (user_id) references auth.users(id) on delete restrict;
alter table public.marketplace_settings add constraint marketplace_settings_pkey primary key (key);
alter table public.marketplace_settings add constraint marketplace_settings_updated_by_fkey foreign key (updated_by) references auth.users(id);
alter table public.orders add constraint orders_pkey primary key (id);
alter table public.orders add constraint orders_status_check check (status = any (array['pending','paid','processing','completed','cancelled','refunded','disputed']::text[]));
alter table public.orders add constraint orders_subtotal_check check (subtotal >= 0);
alter table public.orders add constraint orders_total_check check (total >= 0);
alter table public.orders add constraint orders_user_id_fkey foreign key (user_id) references auth.users(id) on delete restrict;
alter table public.profiles add constraint profiles_id_fkey foreign key (id) references auth.users(id) on delete cascade;
alter table public.profiles add constraint profiles_pkey primary key (id);
alter table public.profiles add constraint profiles_telegram_id_key unique (telegram_id);
alter table public.profiles add constraint profiles_username_key unique (username);
alter table public.support_messages add constraint support_message_has_content check (length(trim(body)) > 0 or attachment_path is not null);
alter table public.support_messages add constraint support_messages_pkey primary key (id);
alter table public.support_messages add constraint support_messages_sender_id_fkey foreign key (sender_id) references auth.users(id) on delete restrict;
alter table public.support_messages add constraint support_messages_thread_id_fkey foreign key (thread_id) references public.support_threads(id) on delete cascade;
alter table public.support_threads add constraint support_threads_pkey primary key (id);
alter table public.support_threads add constraint support_threads_status_check check (status = any (array['open','pending','closed']::text[]));
alter table public.support_threads add constraint support_threads_user_id_fkey foreign key (user_id) references auth.users(id) on delete cascade;
alter table public.wallet_accounts add constraint wallet_accounts_balance_check check (balance >= 0);
alter table public.wallet_accounts add constraint wallet_accounts_pkey primary key (user_id);
alter table public.wallet_accounts add constraint wallet_accounts_user_id_fkey foreign key (user_id) references auth.users(id) on delete cascade;
alter table public.wallet_transactions add constraint wallet_transactions_pkey primary key (id);
alter table public.wallet_transactions add constraint wallet_transactions_reference_key unique (reference);
alter table public.wallet_transactions add constraint wallet_transactions_status_check check (status = any (array['pending','completed','rejected','cancelled']::text[]));
alter table public.wallet_transactions add constraint wallet_transactions_transaction_type_check check (transaction_type = any (array['deposit','withdrawal','purchase','refund','adjustment','referral']::text[]));
alter table public.wallet_transactions add constraint wallet_transactions_user_id_fkey foreign key (user_id) references auth.users(id) on delete cascade;
alter table public.withdrawals add constraint withdrawals_amount_check check (amount > 0);
alter table public.withdrawals add constraint withdrawals_pkey primary key (id);
alter table public.withdrawals add constraint withdrawals_reviewed_by_fkey foreign key (reviewed_by) references auth.users(id);
alter table public.withdrawals add constraint withdrawals_status_check check (status = any (array['pending','approved','paid','rejected','cancelled']::text[]));
alter table public.withdrawals add constraint withdrawals_user_id_fkey foreign key (user_id) references auth.users(id) on delete restrict;

-- Secondary indexes (exact index definitions read from the live database)
create index recovery_challenges_user_idx on private.password_recovery_challenges using btree (user_id, created_at desc);
create index telegram_link_challenges_expiry_idx on private.telegram_link_challenges using btree (expires_at);
create index catalog_products_active_idx on public.catalog_products using btree (is_active, sort_order);
create index catalog_products_category_idx on public.catalog_products using btree (category_id, sort_order);
create index deposits_reviewed_by_idx on public.deposits using btree (reviewed_by);
create index deposits_user_created_idx on public.deposits using btree (user_id, created_at desc);
create unique index deposits_user_request_key_uidx on public.deposits using btree (user_id, request_key) where request_key is not null;
create index marketplace_settings_updated_by_idx on public.marketplace_settings using btree (updated_by);
create index orders_user_created_idx on public.orders using btree (user_id, created_at desc);
create unique index profiles_referral_code_uidx on public.profiles using btree (referral_code) where referral_code is not null;
create index support_messages_sender_idx on public.support_messages using btree (sender_id);
create index support_messages_thread_created_idx on public.support_messages using btree (thread_id, created_at);
create index support_threads_user_updated_idx on public.support_threads using btree (user_id, updated_at desc);
create index wallet_transactions_user_created_idx on public.wallet_transactions using btree (user_id, created_at desc);
create index withdrawals_reviewed_by_idx on public.withdrawals using btree (reviewed_by);
create index withdrawals_user_created_idx on public.withdrawals using btree (user_id, created_at desc);
create unique index withdrawals_user_request_key_uidx on public.withdrawals using btree (user_id, request_key) where request_key is not null;

-- Row Level Security is enabled on every table below.
alter table private.api_rate_limits enable row level security;
alter table private.marketplace_bootstrap_state enable row level security;
alter table private.password_recovery_challenges enable row level security;
alter table private.telegram_accounts enable row level security;
alter table private.telegram_link_challenges enable row level security;
alter table private.user_roles enable row level security;
alter table public.catalog_categories enable row level security;
alter table public.catalog_products enable row level security;
alter table public.deposits enable row level security;
alter table public.marketplace_settings enable row level security;
alter table public.orders enable row level security;
alter table public.profiles enable row level security;
alter table public.support_messages enable row level security;
alter table public.support_threads enable row level security;
alter table public.wallet_accounts enable row level security;
alter table public.wallet_transactions enable row level security;
alter table public.withdrawals enable row level security;

-- IMPORTANT: This archival snapshot is intentionally not a complete deployable
-- migration. It does not include the live RLS policy bodies, grants, functions,
-- triggers, storage policies/bucket, Auth trigger, or Edge Function source.
-- Do not apply it to the production project. It is a source-control recovery aid.
