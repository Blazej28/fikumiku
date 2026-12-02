-- Fikumiku: printed books shipped to the mom's home (coming soon, via Gelato).
-- One row of settings the superadmin edits in /panel/admin/druk. Moms only read it
-- to see the price. Safe to run more than once. Touches only fk_ tables.
create table if not exists public.fk_print_settings (
  id smallint primary key default 1 check (id = 1),
  margin numeric not null default 0.33 check (margin >= 0 and margin < 0.9),   -- 0.33 = 33%
  product_net_pln numeric not null default 38.31,  -- Gelato softcover photo book, from (excl. VAT)
  shipping_pln numeric not null default 25,        -- delivery in Poland, gross (estimate until the first order)
  vat numeric not null default 0.23,
  enabled boolean not null default false,          -- false = "wkrótce" on the site
  updated_at timestamptz not null default now()
);
insert into public.fk_print_settings (id) values (1) on conflict (id) do nothing;
alter table public.fk_print_settings enable row level security;
drop policy if exists "fk print settings read" on public.fk_print_settings;
create policy "fk print settings read" on public.fk_print_settings for select to authenticated using (true);
drop policy if exists "fk print settings admin" on public.fk_print_settings;
create policy "fk print settings admin" on public.fk_print_settings for update to authenticated
  using ((select private.fk_is_admin())) with check ((select private.fk_is_admin()));
