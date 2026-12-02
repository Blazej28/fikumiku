-- Fikumiku: abonament obok portfela (np. 19 zł miesięcznie za 100 kolorowanek).
-- Co miesiąc opłacona faktura Stripe dopisuje do portfela wartość N kolorowanek
-- po aktualnej cenie. Uruchom po billing.sql. Dotyka tylko tabel fk_.
alter table public.fk_billing_settings add column if not exists sub_enabled boolean not null default false;
alter table public.fk_billing_settings add column if not exists sub_price_pln numeric(8,2) not null default 19 check (sub_price_pln > 0);
alter table public.fk_billing_settings add column if not exists sub_pages int not null default 100 check (sub_pages > 0);

create table if not exists public.fk_subscriptions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  stripe_subscription text unique not null,
  stripe_customer text,
  status text not null default 'active',          -- active, past_due, canceled, ...
  cancel_at_period_end boolean not null default false,
  current_period_end timestamptz,
  price_pln numeric(8,2),
  pages int,
  updated_at timestamptz not null default now()
);
alter table public.fk_subscriptions enable row level security;
drop policy if exists "fk subscriptions read own" on public.fk_subscriptions;
create policy "fk subscriptions read own" on public.fk_subscriptions for select to authenticated
  using ((select auth.uid()) = user_id or (select private.fk_is_admin()));
