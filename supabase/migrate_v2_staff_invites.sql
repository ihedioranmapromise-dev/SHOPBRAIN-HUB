-- Run once in Supabase SQL Editor

create table if not exists public.shop_invites (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  email text not null,
  display_name text,
  token text not null unique,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'revoked')),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  accepted_at timestamptz
);

create index if not exists shop_invites_shop_id_idx on public.shop_invites(shop_id);
create index if not exists shop_invites_token_idx on public.shop_invites(token);
create index if not exists shop_invites_email_idx on public.shop_invites(email);

alter table public.shop_invites enable row level security;

create policy "Members can view invites for their shop"
  on public.shop_invites for select
  using (public.is_shop_member(shop_id));

create policy "Owners can insert invites"
  on public.shop_invites for insert
  with check (
    exists (
      select 1 from public.shops s
      where s.id = shop_id and s.owner_id = auth.uid()
    )
  );

create policy "Owners can update invites"
  on public.shop_invites for update
  using (
    exists (
      select 1 from public.shops s
      where s.id = shop_id and s.owner_id = auth.uid()
    )
  );

-- Anyone authenticated can read invite by token to accept (via app logic)
create policy "Authenticated can select pending invite by token path"
  on public.shop_invites for select
  using (status = 'pending');
