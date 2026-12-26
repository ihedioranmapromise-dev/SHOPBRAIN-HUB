-- Payment split on sales: cash + transfer + credit on one bill
alter table public.sales add column if not exists cash_amount numeric default 0;
alter table public.sales add column if not exists transfer_amount numeric default 0;
alter table public.sales add column if not exists amount_paid numeric default 0;
alter table public.sales add column if not exists balance_due numeric default 0;
alter table public.sales add column if not exists customer_name text;
alter table public.sales add column if not exists customer_id uuid references public.customers(id);
alter table public.sales add column if not exists payment_method text default 'mixed';

alter table public.shops add column if not exists allow_credit boolean default true;
alter table public.shops add column if not exists low_stock_threshold integer default 5;
alter table public.shops add column if not exists require_customer_on_credit boolean default true;
