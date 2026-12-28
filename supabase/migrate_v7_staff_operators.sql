-- ShopBrain v7: local staff (name + simple password), sale operator stamp
-- Run in Supabase SQL Editor

create table if not exists public.shop_staff (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  display_name text not null,
  pin_hash text not null,
  permissions jsonb not null default '{}'::jsonb,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists shop_staff_shop_id_idx on public.shop_staff(shop_id);

alter table public.shop_staff enable row level security;

drop policy if exists "shop_staff_member_all" on public.shop_staff;
create policy "shop_staff_member_all" on public.shop_staff
  for all using (
    exists (
      select 1 from public.shop_members m
      where m.shop_id = shop_staff.shop_id and m.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.shop_members m
      where m.shop_id = shop_staff.shop_id and m.user_id = auth.uid()
    )
  );

alter table public.sales add column if not exists operator_id uuid;
alter table public.sales add column if not exists operator_name text;

alter table public.debt_payments add column if not exists cash_amount numeric default 0;
alter table public.debt_payments add column if not exists transfer_amount numeric default 0;

do $$
begin
  begin
    alter publication supabase_realtime add table public.shop_staff;
  exception when others then null;
  end;
end $$;
