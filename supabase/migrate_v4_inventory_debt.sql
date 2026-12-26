-- Steps 4–6: stock movements, customers, debt fields on sales
-- Run once in Supabase SQL Editor

create table if not exists public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  kind text not null check (kind in ('sale', 'restock', 'adjust', 'ocr_import')),
  quantity_delta numeric not null,
  quantity_after numeric,
  reason text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create index if not exists stock_movements_shop_idx on public.stock_movements(shop_id);
create index if not exists stock_movements_product_idx on public.stock_movements(product_id);

alter table public.stock_movements enable row level security;

drop policy if exists "Members read movements" on public.stock_movements;
create policy "Members read movements" on public.stock_movements
  for select using (public.is_shop_member(shop_id));

drop policy if exists "Members insert movements" on public.stock_movements;
create policy "Members insert movements" on public.stock_movements
  for insert with check (public.is_shop_member(shop_id));

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  name text not null,
  phone text,
  note text,
  created_at timestamptz not null default now()
);

create index if not exists customers_shop_idx on public.customers(shop_id);

alter table public.customers enable row level security;

drop policy if exists "Members manage customers" on public.customers;
create policy "Members select customers" on public.customers
  for select using (public.is_shop_member(shop_id));
create policy "Members insert customers" on public.customers
  for insert with check (public.is_shop_member(shop_id));
create policy "Members update customers" on public.customers
  for update using (public.is_shop_member(shop_id));

alter table public.sales add column if not exists customer_id uuid references public.customers(id);
alter table public.sales add column if not exists customer_name text;
alter table public.sales add column if not exists amount_paid numeric default 0;
alter table public.sales add column if not exists balance_due numeric default 0;
alter table public.sales add column if not exists payment_method text default 'cash';

create table if not exists public.debt_payments (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  amount numeric not null,
  note text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create index if not exists debt_payments_shop_idx on public.debt_payments(shop_id);

alter table public.debt_payments enable row level security;

create policy "Members select debt_payments" on public.debt_payments
  for select using (public.is_shop_member(shop_id));
create policy "Members insert debt_payments" on public.debt_payments
  for insert with check (public.is_shop_member(shop_id));

-- Optional: add movements table to realtime after enabling in dashboard
