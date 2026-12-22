-- Run once in Supabase SQL Editor (safe to re-run)

alter table public.shops add column if not exists address text;
alter table public.shops add column if not exists phone text;
alter table public.shops add column if not exists owner_display_name text;
alter table public.shops add column if not exists currency text not null default 'NGN';
alter table public.shops add column if not exists sell_mode text default 'mixed';
alter table public.shops add column if not exists track_quantity boolean not null default true;
alter table public.shops add column if not exists track_cost boolean not null default true;
alter table public.shops add column if not exists approx_products text;
alter table public.shops add column if not exists staff_intent text;
alter table public.shops add column if not exists registration_note text;

alter table public.products add column if not exists unit text default 'pcs';
alter table public.products add column if not exists image_url text;
alter table public.products add column if not exists note text;
