-- ShopBrain v9: staff independent login support
-- Run in Supabase SQL Editor after v7/v8

alter table public.shop_staff add column if not exists auth_user_id uuid;
alter table public.shop_staff add column if not exists auth_email text;

create index if not exists shop_staff_auth_user_idx on public.shop_staff(auth_user_id);

-- Public-safe: resolve shop label for staff-login page (id only, no secrets)
create or replace function public.staff_login_shop(p_shop_id uuid)
returns table (id uuid, name text)
language sql
security definer
set search_path = public
as $$
  select s.id, s.name from public.shops s where s.id = p_shop_id;
$$;

revoke all on function public.staff_login_shop(uuid) from public;
grant execute on function public.staff_login_shop(uuid) to anon, authenticated;

-- List active staff display names for a shop (login picker)
create or replace function public.staff_login_names(p_shop_id uuid)
returns table (id uuid, display_name text)
language sql
security definer
set search_path = public
as $$
  select st.id, st.display_name
  from public.shop_staff st
  where st.shop_id = p_shop_id and st.active = true
  order by st.display_name;
$$;

revoke all on function public.staff_login_names(uuid) from public;
grant execute on function public.staff_login_names(uuid) to anon, authenticated;
