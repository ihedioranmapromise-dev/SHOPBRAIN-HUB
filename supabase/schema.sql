-- ShopBrain Hub — Step 1 schema
-- Run this once in Supabase → SQL Editor → New query → Run

-- Shops (one owner creates a shop)
create table if not exists public.shops (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  type text not null check (type in ('fabrics', 'electronics', 'supermarket', 'other')),
  city text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists shops_owner_id_idx on public.shops(owner_id);

-- Staff (owner is also a member; staff invited later)
create table if not exists public.shop_members (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'staff')),
  display_name text,
  created_at timestamptz not null default now(),
  unique (shop_id, user_id)
);

create index if not exists shop_members_user_id_idx on public.shop_members(user_id);
create index if not exists shop_members_shop_id_idx on public.shop_members(shop_id);

-- Products / stock
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  name text not null,
  sku text,
  quantity numeric not null default 0,
  unit_price numeric,
  cost_price numeric,
  locked boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists products_shop_id_idx on public.products(shop_id);

-- Sales
create table if not exists public.sales (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  created_by uuid references auth.users(id),
  total numeric not null default 0,
  note text,
  created_at timestamptz not null default now()
);

create index if not exists sales_shop_id_idx on public.sales(shop_id);
create index if not exists sales_created_at_idx on public.sales(created_at desc);

create table if not exists public.sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  quantity numeric not null,
  unit_price numeric not null,
  line_total numeric not null
);

create index if not exists sale_items_sale_id_idx on public.sale_items(sale_id);

-- Day closes
create table if not exists public.day_closes (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  close_date date not null,
  sales_total numeric not null default 0,
  sales_count int not null default 0,
  approved boolean not null default false,
  approved_by uuid references auth.users(id),
  approved_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  unique (shop_id, close_date)
);

create index if not exists day_closes_shop_id_idx on public.day_closes(shop_id);

-- RLS
alter table public.shops enable row level security;
alter table public.shop_members enable row level security;
alter table public.products enable row level security;
alter table public.sales enable row level security;
alter table public.sale_items enable row level security;
alter table public.day_closes enable row level security;

-- Helper: member of shop
create or replace function public.is_shop_member(p_shop_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.shop_members m
    where m.shop_id = p_shop_id and m.user_id = auth.uid()
  );
$$;

-- Shops policies
create policy "Owners can insert own shop"
  on public.shops for insert
  with check (auth.uid() = owner_id);

create policy "Members can view shop"
  on public.shops for select
  using (public.is_shop_member(id) or owner_id = auth.uid());

create policy "Owner can update shop"
  on public.shops for update
  using (owner_id = auth.uid());

-- Members policies
create policy "Members can view members"
  on public.shop_members for select
  using (public.is_shop_member(shop_id));

create policy "Owner can insert members"
  on public.shop_members for insert
  with check (
    exists (
      select 1 from public.shops s
      where s.id = shop_id and s.owner_id = auth.uid()
    )
    or (user_id = auth.uid() and role = 'owner')
  );

create policy "Owner can update/delete members"
  on public.shop_members for update
  using (
    exists (select 1 from public.shops s where s.id = shop_id and s.owner_id = auth.uid())
  );

create policy "Owner can delete members"
  on public.shop_members for delete
  using (
    exists (select 1 from public.shops s where s.id = shop_id and s.owner_id = auth.uid())
  );

-- Products
create policy "Members manage products"
  on public.products for all
  using (public.is_shop_member(shop_id))
  with check (public.is_shop_member(shop_id));

-- Sales
create policy "Members manage sales"
  on public.sales for all
  using (public.is_shop_member(shop_id))
  with check (public.is_shop_member(shop_id));

create policy "Members manage sale_items"
  on public.sale_items for all
  using (
    exists (
      select 1 from public.sales s
      where s.id = sale_id and public.is_shop_member(s.shop_id)
    )
  )
  with check (
    exists (
      select 1 from public.sales s
      where s.id = sale_id and public.is_shop_member(s.shop_id)
    )
  );

-- Day closes
create policy "Members manage day_closes"
  on public.day_closes for all
  using (public.is_shop_member(shop_id))
  with check (public.is_shop_member(shop_id));
