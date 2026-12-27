-- Receipt identity, void, receipt branding on shops
-- Free features only

alter table public.sales add column if not exists receipt_number text;
alter table public.sales add column if not exists voided boolean not null default false;
alter table public.sales add column if not exists void_reason text;
alter table public.sales add column if not exists voided_at timestamptz;
alter table public.sales add column if not exists voided_by uuid references auth.users(id);

create unique index if not exists sales_shop_receipt_number_uidx
  on public.sales (shop_id, receipt_number)
  where receipt_number is not null;

alter table public.shops add column if not exists receipt_header text;
alter table public.shops add column if not exists receipt_footer text;
alter table public.shops add column if not exists business_label text;
-- business_label = free-text type e.g. "Ebuka Gadgets"
