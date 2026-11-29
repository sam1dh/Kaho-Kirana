-- Kaho Kirana schema (Postgres / Supabase)
-- The API runs this automatically on startup (idempotent). You can also paste it into the Supabase SQL editor.

create extension if not exists pgcrypto;

create table if not exists shops (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  owner_name  text,
  phone       text,
  address     text,
  language    text not null default 'hi',
  languages   text[] not null default '{hi}',
  created_at  timestamptz not null default now()
);

create table if not exists distributors (
  id         uuid primary key default gen_random_uuid(),
  shop_id    uuid not null references shops(id) on delete cascade,
  name       text not null,
  phone      text,
  created_at timestamptz not null default now()
);

create table if not exists products (
  id             uuid primary key default gen_random_uuid(),
  shop_id        uuid not null references shops(id) on delete cascade,
  name_en        text not null,
  name_hi        text,
  aliases        text[] not null default '{}',
  unit           text not null default 'pc' check (unit in ('pc','kg','l')),
  pack_size      numeric(10,3) not null default 1,     -- 1 = 1kg pack, 0.5 = 500ml pack
  price          numeric(10,2) not null check (price >= 0),
  stock          numeric(12,3) not null default 0,     -- in packs
  reorder_level  numeric(12,3) not null default 10,
  reorder_qty    numeric(12,3) not null default 48,    -- 48 = 1 peti
  distributor_id uuid references distributors(id) on delete set null,
  created_at     timestamptz not null default now()
);

create table if not exists customers (
  id         uuid primary key default gen_random_uuid(),
  shop_id    uuid not null references shops(id) on delete cascade,
  name       text not null,
  name_hi    text,
  aliases    text[] not null default '{}',
  phone      text,
  balance    numeric(12,2) not null default 0,         -- amount owed (baaki)
  created_at timestamptz not null default now()
);

create table if not exists bills (
  id          uuid primary key default gen_random_uuid(),
  shop_id     uuid not null references shops(id) on delete cascade,
  customer_id uuid references customers(id) on delete set null,
  payment     text not null check (payment in ('cash','upi','credit')),
  total       numeric(12,2) not null,
  items       jsonb not null,
  voided      boolean not null default false,
  created_at  timestamptz not null default now()
);

create table if not exists ledger_entries (
  id          uuid primary key default gen_random_uuid(),
  shop_id     uuid not null references shops(id) on delete cascade,
  customer_id uuid not null references customers(id) on delete cascade,
  bill_id     uuid references bills(id) on delete set null,
  amount      numeric(12,2) not null,                  -- + credit given, - payment / reversal
  note        text,
  created_at  timestamptz not null default now()
);

create table if not exists stock_batches (
  id             uuid primary key default gen_random_uuid(),
  shop_id        uuid not null references shops(id) on delete cascade,
  product_id     uuid not null references products(id) on delete cascade,
  distributor_id uuid references distributors(id) on delete set null,
  qty            numeric(12,3) not null,
  cost           numeric(12,2),
  expiry         date,
  created_at     timestamptz not null default now()
);

create table if not exists action_log (
  id         uuid primary key default gen_random_uuid(),
  shop_id    uuid not null references shops(id) on delete cascade,
  type       text not null,                            -- 'bill' | 'stock'
  payload    jsonb not null,
  undone     boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists products_shop_idx  on products(shop_id);
create index if not exists customers_shop_idx on customers(shop_id);
create index if not exists bills_shop_time    on bills(shop_id, created_at desc);
create index if not exists ledger_cust_idx    on ledger_entries(customer_id, created_at desc);
create index if not exists batches_expiry_idx on stock_batches(shop_id, expiry);
create index if not exists actions_shop_time  on action_log(shop_id, created_at desc);

-- The frontend never talks to Supabase directly; only the API does (as the table owner).
-- Enabling RLS with no policies blocks the public anon/authenticated roles as a safety net.
alter table shops          enable row level security;
alter table distributors   enable row level security;
alter table products       enable row level security;
alter table customers      enable row level security;
alter table bills          enable row level security;
alter table ledger_entries enable row level security;
alter table stock_batches  enable row level security;
alter table action_log     enable row level security;
