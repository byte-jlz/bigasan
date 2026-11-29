-- =============================================================
-- Bigasan: live sync (run AFTER schema.sql)
-- Paste into Supabase → SQL Editor → Run. Safe to run again.
--
-- Each sale, payment, customer and rice is its own row, so two phones
-- saving at the same time never overwrite each other, and every
-- signed-in phone/browser gets changes live (Supabase Realtime).
-- =============================================================

-- Rice varieties (archived = removed from the list, kept for history)
create table if not exists public.rices (
  id text primary key,
  name text not null,
  cash_price numeric(12, 2) not null default 0,
  utang_price numeric(12, 2) not null default 0,
  sack_kg numeric(10, 2) not null default 25,
  archived boolean not null default false,
  updated_at timestamptz not null default now()
);

-- Customers (reminder = due date settings, shared by all owner devices)
create table if not exists public.customers (
  id text primary key,
  name text not null,
  phone text,
  address text,
  reminder jsonb,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Sales, utang and payments. Never edited after saving except "deleted" (to fix a mistake).
create table if not exists public.txns (
  id text primary key,
  kind text not null check (kind in ('sale', 'payment')),
  date timestamptz not null default now(),
  amount numeric(12, 2) not null,
  paid_with text not null check (paid_with in ('cash', 'utang', 'gcash', 'other')),
  customer_id text,
  rice_id text,
  rice_name text,
  kg numeric(10, 2),
  price_per_kg numeric(12, 2),
  cash_received numeric(12, 2),
  note text,
  deleted boolean not null default false,
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now()
);
create index if not exists txns_date_idx on public.txns (date desc);
create index if not exists txns_customer_idx on public.txns (customer_id);

-- Stock deliveries and corrections. Stock on hand = these added up minus kilos sold,
-- so two phones selling at once can't get the count wrong.
create table if not exists public.stock_moves (
  id text primary key,
  rice_id text not null,
  kg numeric(10, 2) not null,
  kind text not null check (kind in ('restock', 'adjust')),
  at timestamptz not null default now(),
  created_by uuid default auth.uid()
);
create index if not exists stock_moves_rice_idx on public.stock_moves (rice_id);

-- Owners only (Developers get nothing). No delete rules: removing is done with archived/deleted.
do $$
declare t text;
begin
  foreach t in array array['rices', 'customers', 'txns', 'stock_moves'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "owners read" on public.%I', t);
    execute format('create policy "owners read" on public.%I for select to authenticated using (public.is_owner())', t);
    execute format('drop policy if exists "owners insert" on public.%I', t);
    execute format('create policy "owners insert" on public.%I for insert to authenticated with check (public.is_owner())', t);
    execute format('drop policy if exists "owners update" on public.%I', t);
    execute format('create policy "owners update" on public.%I for update to authenticated using (public.is_owner()) with check (public.is_owner())', t);
  end loop;
end $$;

-- Turn on live updates for these tables
do $$
declare t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['rices', 'customers', 'txns', 'stock_moves'] loop
      if not exists (
        select 1 from pg_publication_tables
        where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
      ) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;
