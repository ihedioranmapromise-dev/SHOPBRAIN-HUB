-- ShopBrain v8: storefront + shop public slug
-- Run in Supabase SQL Editor

alter table public.shops add column if not exists store_enabled boolean default false;
alter table public.shops add column if not exists store_slug text;
alter table public.shops add column if not exists support_email text;
alter table public.shops add column if not exists about_text text;

create unique index if not exists shops_store_slug_uidx on public.shops (store_slug) where store_slug is not null;

create table if not exists public.store_orders (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  customer_name text not null,
  customer_phone text,
  customer_note text,
  status text not null default 'pending',
  total numeric not null default 0,
  receipt_sale_id uuid,
  created_at timestamptz not null default now(),
  approved_at timestamptz,
  approved_by uuid
);

create table if not exists public.store_order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.store_orders(id) on delete cascade,
  product_id uuid,
  product_name text not null,
  quantity numeric not null,
  unit_price numeric not null,
  line_total numeric not null
);

create index if not exists store_orders_shop_idx on public.store_orders(shop_id);

alter table public.store_orders enable row level security;
alter table public.store_order_items enable row level security;

drop policy if exists "store_orders_member" on public.store_orders;
create policy "store_orders_member" on public.store_orders
  for all using (
    exists (select 1 from public.shop_members m where m.shop_id = store_orders.shop_id and m.user_id = auth.uid())
  )
  with check (
    exists (select 1 from public.shop_members m where m.shop_id = store_orders.shop_id and m.user_id = auth.uid())
  );

drop policy if exists "store_order_items_member" on public.store_order_items;
create policy "store_order_items_member" on public.store_order_items
  for all using (
    exists (
      select 1 from public.store_orders o
      join public.shop_members m on m.shop_id = o.shop_id
      where o.id = store_order_items.order_id and m.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.store_orders o
      join public.shop_members m on m.shop_id = o.shop_id
      where o.id = store_order_items.order_id and m.user_id = auth.uid()
    )
  );

-- Public read of enabled stores handled via anon edge-safe selects in app with service or open policies:
drop policy if exists "store_orders_insert_public" on public.store_orders;
-- Customers insert orders without auth: use security definer function preferred; for free tier allow insert when shop store_enabled
create policy "store_orders_insert_anon" on public.store_orders
  for insert with check (
    exists (select 1 from public.shops s where s.id = shop_id and s.store_enabled = true)
  );

create policy "store_order_items_insert_anon" on public.store_order_items
  for insert with check (
    exists (
      select 1 from public.store_orders o
      join public.shops s on s.id = o.shop_id
      where o.id = order_id and s.store_enabled = true
    )
  );

-- Public can read products of enabled stores (select only)
drop policy if exists "products_public_store" on public.products;
create policy "products_public_store" on public.products
  for select using (
    exists (select 1 from public.shops s where s.id = products.shop_id and s.store_enabled = true)
  );

drop policy if exists "shops_public_store" on public.shops;
create policy "shops_public_store" on public.shops
  for select using (store_enabled = true);
