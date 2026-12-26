-- Step 1–3: multi-shop location fields + member permissions
-- Run once in Supabase SQL Editor

alter table public.shops add column if not exists location_type text default 'shop';
alter table public.shops add column if not exists address text;
alter table public.shops add column if not exists phone text;

-- Free-text location_type: shop | warehouse | branch (app-enforced)

alter table public.shop_members add column if not exists permissions jsonb default '{}'::jsonb;

-- Owner full access helper default applied in app when role = owner

comment on column public.shops.location_type is 'shop | warehouse | branch';
comment on column public.shop_members.permissions is 'JSON flags: sell, view_stock, restock, see_cost, credit, day_view, approve_day, phone, manage_team, adjust_stock';
