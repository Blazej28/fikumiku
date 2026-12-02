-- Płatności: portfel prepaid mamy (w złotych), historia operacji i cennik z marżą.
-- Uruchom po usage.sql. Każdy wpis w fk_usage (obrazek, rozmowa) automatycznie
-- pobiera opłatę z portfela przez trigger, gdy płatności są włączone w superadminie.
-- Dotyka tylko tabel z przedrostkiem fk_ i funkcji fk_ w schemacie private.

-- 1. Cennik (jeden wiersz, zmienia go superadmin w /panel/admin/platnosci)
create table if not exists public.fk_billing_settings (
  id int primary key default 1 check (id = 1),
  enabled boolean not null default false,          -- false = nic nie liczymy; true = licznik kredek działa
  margin_percent numeric(5,2) not null default 33 check (margin_percent >= 0 and margin_percent < 95),
  margin_mode text not null default 'margin' check (margin_mode in ('margin', 'markup')),
  usd_pln numeric(8,4) not null default 4.0 check (usd_pln > 0),
  vat_percent numeric(5,2) not null default 23 check (vat_percent >= 0),
  fee_percent numeric(5,2) not null default 2.5 check (fee_percent >= 0 and fee_percent < 50),
  page_price_pln numeric(8,2) check (page_price_pln is null or page_price_pln > 0), -- stała cena kolorowanki; null = wg kosztu
  est_image_cost_usd numeric(8,4) not null default 0.035,  -- do pokazania mamie „ok. X zł za kolorowankę”
  signup_bonus_pln numeric(8,2) not null default 0 check (signup_bonus_pln >= 0),
  min_topup_pln int not null default 10 check (min_topup_pln >= 2),
  topup_options int[] not null default '{20,50,100}',
  updated_at timestamptz not null default now()
);
insert into public.fk_billing_settings (id) values (1) on conflict do nothing;
-- Tryb testowy: enabled = liczymy opłaty i licznik kredek; blocking = blokujemy, gdy portfel pusty.
alter table public.fk_billing_settings add column if not exists blocking boolean not null default false;
alter table public.fk_billing_settings enable row level security;

-- 2. Portfel mamy
create table if not exists public.fk_wallets (
  user_id uuid primary key references auth.users(id) on delete cascade,
  balance_pln numeric(12,4) not null default 0,
  free boolean not null default false,             -- konto bez opłat (rodzina, testy)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.fk_wallets enable row level security;

-- 3. Historia: każde doładowanie i każda opłata
create table if not exists public.fk_wallet_tx (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('topup', 'charge', 'bonus', 'adjust', 'refund')),
  amount_pln numeric(12,4) not null,               -- + wpływ, − opłata
  balance_after numeric(12,4) not null,
  usage_id uuid unique,                            -- opłata za konkretne wywołanie AI
  cost_usd numeric(12,6),                          -- nasz koszt tego wywołania
  ref text unique,                                 -- np. id sesji Stripe (doładowanie tylko raz)
  note text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists fk_wallet_tx_user_created on public.fk_wallet_tx (user_id, created_at desc);
create index if not exists fk_wallet_tx_created on public.fk_wallet_tx (created_at desc);
alter table public.fk_wallet_tx enable row level security;

-- Odczyt: mama widzi swoje, superadmin wszystko. Zapisy tylko przez funkcje poniżej.
drop policy if exists "fk billing settings read" on public.fk_billing_settings;
create policy "fk billing settings read" on public.fk_billing_settings for select to authenticated using (true);
drop policy if exists "fk billing settings admin" on public.fk_billing_settings;
create policy "fk billing settings admin" on public.fk_billing_settings for update to authenticated
  using ((select private.fk_is_admin())) with check ((select private.fk_is_admin()));
drop policy if exists "fk wallet read" on public.fk_wallets;
create policy "fk wallet read" on public.fk_wallets for select to authenticated
  using ((select auth.uid()) = user_id or (select private.fk_is_admin()));
drop policy if exists "fk wallet tx read" on public.fk_wallet_tx;
create policy "fk wallet tx read" on public.fk_wallet_tx for select to authenticated
  using ((select auth.uid()) = user_id or (select private.fk_is_admin()));

-- Cena dla mamy (brutto, zł) za wywołanie, które nas kosztowało cost_usd.
-- margin: cena = koszt / (1 − marża)  → 33% ceny to zysk (koszt × 1,49)
-- markup: cena = koszt × (1 + narzut) → koszt × 1,33
-- potem doliczamy prowizję operatora płatności i VAT.
create or replace function private.fk_price(cost_usd numeric, kind text) returns numeric
language sql stable security definer set search_path = ''
as $$
  select round(
    case when kind = 'image' and s.page_price_pln is not null then s.page_price_pln
    else (cost_usd * s.usd_pln)
         * case when s.margin_mode = 'markup' then 1 + s.margin_percent / 100 else 1 / (1 - s.margin_percent / 100) end
         / (1 - s.fee_percent / 100)
         * (1 + s.vat_percent / 100)
    end, 4)
  from public.fk_billing_settings s where s.id = 1
$$;

-- Zakłada portfel (z bonusem na start, jeśli ustawiony) i zwraca go.
create or replace function private.fk_wallet_ensure(uid uuid) returns public.fk_wallets
language plpgsql security definer set search_path = ''
as $$
declare w public.fk_wallets; bonus numeric;
begin
  select * into w from public.fk_wallets where user_id = uid;
  if found then return w; end if;
  select coalesce(signup_bonus_pln, 0) into bonus from public.fk_billing_settings where id = 1;
  bonus := coalesce(bonus, 0);
  insert into public.fk_wallets (user_id, balance_pln) values (uid, bonus)
    on conflict (user_id) do nothing
    returning * into w;
  if found and bonus > 0 then
    insert into public.fk_wallet_tx (user_id, kind, amount_pln, balance_after, note)
      values (uid, 'bonus', bonus, bonus, 'Prezent na start');
  end if;
  select * into w from public.fk_wallets where user_id = uid;
  return w;
end $$;

-- Trigger: każde wywołanie AI zapisane w fk_usage pobiera opłatę z portfela.
create or replace function private.fk_charge_usage() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare w public.fk_wallets; price numeric; on_ boolean;
begin
  select enabled into on_ from public.fk_billing_settings where id = 1;
  if not coalesce(on_, false) then return new; end if;
  if exists (select 1 from public.fk_admins a where lower(a.email) = lower(new.user_email)) then return new; end if;
  w := private.fk_wallet_ensure(new.user_id);
  if w.free then return new; end if;
  price := private.fk_price(new.cost_usd, new.kind);
  if coalesce(price, 0) <= 0 then return new; end if;
  update public.fk_wallets set balance_pln = balance_pln - price, updated_at = now()
    where user_id = new.user_id returning * into w;
  insert into public.fk_wallet_tx (user_id, kind, amount_pln, balance_after, usage_id, cost_usd, note)
    values (new.user_id, 'charge', -price, w.balance_pln, new.id, new.cost_usd,
            case when new.kind = 'image' then 'Kolorowanka' else 'Rozmowa z Fiku' end
            || coalesce(' · ' || new.kid_name, ''));
  return new;
end $$;
drop trigger if exists fk_usage_charge on public.fk_usage;
create trigger fk_usage_charge after insert on public.fk_usage
  for each row execute function private.fk_charge_usage();

-- Wpływ na portfel (doładowanie Stripe, korekta). Idempotentne po ref.
create or replace function private.fk_wallet_add(uid uuid, amount numeric, kind_ text, ref_ text, note_ text) returns numeric
language plpgsql security definer set search_path = ''
as $$
declare w public.fk_wallets;
begin
  if ref_ is not null and exists (select 1 from public.fk_wallet_tx where ref = ref_) then
    select * into w from public.fk_wallets where user_id = uid;
    return w.balance_pln;
  end if;
  perform private.fk_wallet_ensure(uid);
  update public.fk_wallets set balance_pln = balance_pln + amount, updated_at = now()
    where user_id = uid returning * into w;
  insert into public.fk_wallet_tx (user_id, kind, amount_pln, balance_after, ref, note)
    values (uid, kind_, amount, w.balance_pln, ref_, coalesce(note_, ''));
  return w.balance_pln;
end $$;

-- Serwer (klucz service_role) po potwierdzonej płatności ze Stripe.
create or replace function public.fk_wallet_credit(uid uuid, amount numeric, ref_ text, note_ text default 'Doładowanie')
returns numeric language sql security definer set search_path = ''
as $$ select private.fk_wallet_add(uid, amount, 'topup', ref_, note_) $$;
revoke all on function public.fk_wallet_credit(uuid, numeric, text, text) from public, anon, authenticated;
grant execute on function public.fk_wallet_credit(uuid, numeric, text, text) to service_role;

-- Serwer: portfel dowolnej mamy (np. przy kolorowance ze zdjęcia przysłanego mailem).
create or replace function public.fk_wallet_for(uid uuid) returns public.fk_wallets
language sql security definer set search_path = ''
as $$ select private.fk_wallet_ensure(uid) $$;
revoke all on function public.fk_wallet_for(uuid) from public, anon, authenticated;
grant execute on function public.fk_wallet_for(uuid) to service_role;

-- Zalogowana mama: mój portfel (zakłada go przy pierwszym wejściu).
create or replace function private.fk_my_wallet() returns public.fk_wallets
language sql security definer set search_path = ''
as $$ select private.fk_wallet_ensure((select auth.uid())) $$;
grant execute on function private.fk_my_wallet() to authenticated;
create or replace function public.fk_my_wallet() returns public.fk_wallets
language sql security invoker set search_path = ''
as $$ select private.fk_my_wallet() $$;
grant execute on function public.fk_my_wallet() to authenticated;

-- Superadmin: korekta salda (np. prezent, zwrot) i konto bez opłat.
create or replace function private.fk_admin_adjust(uid uuid, amount numeric, note_ text) returns numeric
language plpgsql security definer set search_path = ''
as $$
begin
  if not private.fk_is_admin() then raise exception 'Brak uprawnień'; end if;
  return private.fk_wallet_add(uid, amount, 'adjust', null, note_);
end $$;
grant execute on function private.fk_admin_adjust(uuid, numeric, text) to authenticated;
create or replace function public.fk_admin_adjust(uid uuid, amount numeric, note_ text) returns numeric
language sql security invoker set search_path = ''
as $$ select private.fk_admin_adjust(uid, amount, note_) $$;
grant execute on function public.fk_admin_adjust(uuid, numeric, text) to authenticated;

-- Superadmin: dodaj kredyty mamie po e-mailu (konto musi istnieć, np. po zaproszeniu).
create or replace function private.fk_admin_grant(email_ text, amount numeric, note_ text) returns numeric
language plpgsql security definer set search_path = ''
as $$
declare uid uuid;
begin
  if not private.fk_is_admin() then raise exception 'Brak uprawnień'; end if;
  select id into uid from auth.users where lower(email) = lower(trim(email_)) limit 1;
  if uid is null then raise exception 'Nie ma konta z tym e-mailem. Najpierw zaproś tę osobę.'; end if;
  return private.fk_wallet_add(uid, amount, 'bonus', null, note_);
end $$;
grant execute on function private.fk_admin_grant(text, numeric, text) to authenticated;
create or replace function public.fk_admin_grant(email_ text, amount numeric, note_ text) returns numeric
language sql security invoker set search_path = ''
as $$ select private.fk_admin_grant(email_, amount, note_) $$;
grant execute on function public.fk_admin_grant(text, numeric, text) to authenticated;

create or replace function private.fk_admin_set_free(uid uuid, free_ boolean) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not private.fk_is_admin() then raise exception 'Brak uprawnień'; end if;
  perform private.fk_wallet_ensure(uid);
  update public.fk_wallets set free = free_, updated_at = now() where user_id = uid;
end $$;
grant execute on function private.fk_admin_set_free(uuid, boolean) to authenticated;
create or replace function public.fk_admin_set_free(uid uuid, free_ boolean) returns void
language sql security invoker set search_path = ''
as $$ select private.fk_admin_set_free(uid, free_) $$;
grant execute on function public.fk_admin_set_free(uuid, boolean) to authenticated;

-- Superadmin: lista kont mam z saldem (e-mail z auth.users tylko dla adminów).
create or replace function private.fk_admin_wallets()
returns table (user_id uuid, email text, balance_pln numeric, free boolean, topups_pln numeric, charges_pln numeric, cost_usd numeric)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not private.fk_is_admin() then raise exception 'Brak uprawnień'; end if;
  return query
    select w.user_id, u.email::text, w.balance_pln, w.free,
      coalesce((select sum(t.amount_pln) from public.fk_wallet_tx t where t.user_id = w.user_id and t.kind = 'topup'), 0),
      coalesce((select -sum(t.amount_pln) from public.fk_wallet_tx t where t.user_id = w.user_id and t.kind = 'charge'), 0),
      coalesce((select sum(t.cost_usd) from public.fk_wallet_tx t where t.user_id = w.user_id and t.kind = 'charge'), 0)
    from public.fk_wallets w join auth.users u on u.id = w.user_id
    order by w.updated_at desc;
end $$;
grant execute on function private.fk_admin_wallets() to authenticated;
create or replace function public.fk_admin_wallets()
returns table (user_id uuid, email text, balance_pln numeric, free boolean, topups_pln numeric, charges_pln numeric, cost_usd numeric)
language sql stable security invoker set search_path = ''
as $$ select * from private.fk_admin_wallets() $$;
grant execute on function public.fk_admin_wallets() to authenticated;

-- Funkcje wewnętrzne nie są dostępne bezpośrednio dla nikogo.
revoke all on function private.fk_price(numeric, text) from public;
revoke all on function private.fk_wallet_ensure(uuid) from public;
revoke all on function private.fk_wallet_add(uuid, numeric, text, text, text) from public;
revoke all on function private.fk_charge_usage() from public;

-- Konto bez opłat dla wybranej osoby (SQL Editor):
-- update public.fk_wallets set free = true where user_id = (select id from auth.users where email = 'mama@example.com');
