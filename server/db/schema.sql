-- Expensive schema. Idempotent. Service-role access only (RLS on, no anon policies).

create extension if not exists vector;

create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  base_currency char(3) not null default 'USD',
  created_at timestamptz not null default now()
);

create table if not exists accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  type text not null check (type in ('credit_card', 'bank', 'cash', 'payment_app')),
  currency char(3) not null default 'USD',
  institution text,
  last4 text,
  created_at timestamptz not null default now()
);

create table if not exists categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade, -- null = global
  name text not null,
  parent_id uuid references categories(id) on delete set null,
  color text,
  icon text
);
create unique index if not exists categories_global_name
  on categories (name) where user_id is null and parent_id is null;
create unique index if not exists categories_global_child
  on categories (name, parent_id) where user_id is null and parent_id is not null;

create table if not exists merchants (
  id uuid primary key default gen_random_uuid(),
  normalized_name text not null unique,
  display_name text,
  default_category_id uuid references categories(id) on delete set null,
  embedding vector(1536),
  created_at timestamptz not null default now()
);

create table if not exists receipts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  storage_path text not null,
  ocr_status text not null default 'pending' check (ocr_status in ('pending', 'done', 'failed')),
  parsed jsonb,
  created_at timestamptz not null default now()
);

create table if not exists transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  account_id uuid not null references accounts(id) on delete cascade,
  date date not null,
  amount_original numeric(14, 2) not null,
  currency char(3) not null default 'USD',
  amount_base numeric(14, 2) not null,
  kind text not null check (kind in ('expense', 'income', 'transfer')),
  merchant_raw text,
  merchant_id uuid references merchants(id) on delete set null,
  category_id uuid references categories(id) on delete set null,
  source text not null check (source in ('card_statement', 'bank_statement', 'receipt', 'manual', 'cash', 'plaid')),
  counterparty_account_id uuid references accounts(id) on delete set null,
  installment_current int,
  installment_total int,
  dedup_hash text not null unique,
  receipt_id uuid references receipts(id) on delete set null,
  notes text,
  created_at timestamptz not null default now()
);
create index if not exists txns_user_date on transactions (user_id, date desc);
create index if not exists txns_account on transactions (account_id);
create index if not exists txns_merchant on transactions (merchant_id);
create index if not exists txns_category on transactions (category_id);
create index if not exists txns_user_kind on transactions (user_id, kind);

create table if not exists recurring_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  merchant_id uuid not null references merchants(id) on delete cascade,
  expected_amount numeric(14, 2) not null,
  cadence text not null check (cadence in ('weekly', 'monthly', 'quarterly', 'annual')),
  next_expected_date date,
  price_history jsonb not null default '[]',
  status text not null default 'active' check (status in ('active', 'cancelled', 'paused')),
  created_at timestamptz not null default now(),
  unique (user_id, merchant_id)
);

create table if not exists imports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  account_id uuid references accounts(id) on delete set null,
  source_type text not null,
  filename text,
  status text not null default 'processing' check (status in ('processing', 'done', 'failed')),
  row_count int,
  inserted_count int,
  skipped_dupes int,
  error jsonb,
  created_at timestamptz not null default now()
);

create table if not exists budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid not null references categories(id) on delete cascade,
  monthly_limit numeric(14, 2) not null,
  created_at timestamptz not null default now(),
  unique (user_id, category_id)
);

create table if not exists insights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  dedupe_key text not null,
  type text not null,
  title text not null,
  body text,
  estimated_annual_savings numeric(14, 2),
  evidence jsonb,
  status text not null default 'new' check (status in ('new', 'seen', 'acted', 'dismissed', 'remind')),
  created_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);

create table if not exists user_category_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  merchant_id uuid not null references merchants(id) on delete cascade,
  category_id uuid not null references categories(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, merchant_id)
);

create table if not exists exchange_rates (
  date date not null,
  base char(3) not null,
  quote char(3) not null,
  rate numeric(14, 6) not null,
  primary key (date, base, quote)
);

-- Service role bypasses RLS; enabled as defense-in-depth for any future
-- client-side (anon key) access — default deny.
alter table profiles enable row level security;
alter table accounts enable row level security;
alter table categories enable row level security;
alter table merchants enable row level security;
alter table receipts enable row level security;
alter table transactions enable row level security;
alter table recurring_items enable row level security;
alter table imports enable row level security;
alter table budgets enable row level security;
alter table insights enable row level security;
alter table user_category_rules enable row level security;
alter table exchange_rates enable row level security;
