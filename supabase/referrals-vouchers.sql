-- Fikumiku: polecenia (mama poleca mamę) i bony prezentowe na doładowanie portfela.
-- Uruchom po billing.sql. Dotyka tylko tabel fk_ i funkcji fk_ w schemacie private.

-- Ile dostaje każda z mam za polecenie (ustawia superadmin w Płatnościach).
alter table public.fk_billing_settings add column if not exists referral_bonus_pln numeric(8,2) not null default 5 check (referral_bonus_pln >= 0);

-- 1. Polecenia: kto kogo polecił. Nagroda dla obu po pierwszym opłaconym doładowaniu poleconej.
create table if not exists public.fk_referrals (
  referred_id uuid primary key references auth.users(id) on delete cascade,
  referrer_id uuid not null references auth.users(id) on delete cascade,
  bonus_pln numeric(8,2),
  rewarded_at timestamptz,
  created_at timestamptz not null default now(),
  check (referred_id <> referrer_id)
);
create index if not exists fk_referrals_referrer on public.fk_referrals (referrer_id);
alter table public.fk_referrals enable row level security;
drop policy if exists "fk referrals read own" on public.fk_referrals;
create policy "fk referrals read own" on public.fk_referrals for select to authenticated
  using ((select auth.uid()) in (referrer_id, referred_id));

-- Serwer (webhook Stripe): zapisuje polecenie i nagradza obie mamy jeden raz.
create or replace function public.fk_referral_reward(referred uuid, referrer uuid) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare r public.fk_referrals; bonus numeric;
begin
  if referrer is null or referred = referrer or not exists (select 1 from auth.users where id = referrer) then
    return false;
  end if;
  insert into public.fk_referrals (referred_id, referrer_id) values (referred, referrer) on conflict do nothing;
  select * into r from public.fk_referrals where referred_id = referred for update;
  if r.rewarded_at is not null then return false; end if;
  select referral_bonus_pln into bonus from public.fk_billing_settings where id = 1;
  if coalesce(bonus, 0) <= 0 then return false; end if;
  perform private.fk_wallet_add(r.referrer_id, bonus, 'bonus', 'ref:' || referred || ':referrer', 'Bonus za polecenie znajomej');
  perform private.fk_wallet_add(referred, bonus, 'bonus', 'ref:' || referred || ':referred', 'Bonus na start z polecenia');
  update public.fk_referrals set rewarded_at = now(), bonus_pln = bonus where referred_id = referred;
  return true;
end $$;
revoke all on function public.fk_referral_reward(uuid, uuid) from public, anon, authenticated;
grant execute on function public.fk_referral_reward(uuid, uuid) to service_role;

-- 2. Bony prezentowe: mama kupuje doładowanie dla innej mamy (albo babcia dla rodziny).
create table if not exists public.fk_vouchers (
  code text primary key,                       -- np. FIKU-7K2Q-M4PA
  amount_pln numeric(8,2) not null check (amount_pln > 0),
  buyer_id uuid references auth.users(id) on delete set null,
  from_name text not null default '',
  recipient_email text not null,
  recipient_name text not null default '',
  message text not null default '',
  status text not null default 'pending' check (status in ('pending', 'paid', 'redeemed')),
  stripe_session text unique,
  redeemed_by uuid references auth.users(id) on delete set null,
  redeemed_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.fk_vouchers enable row level security;
drop policy if exists "fk vouchers read own" on public.fk_vouchers;
create policy "fk vouchers read own" on public.fk_vouchers for select to authenticated
  using ((select auth.uid()) in (buyer_id, redeemed_by) or (select private.fk_is_admin()));

-- Serwer (webhook Stripe): bon opłacony. Zwraca true tylko za pierwszym razem.
create or replace function public.fk_voucher_paid(code_ text, session_ text) returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  update public.fk_vouchers set status = 'paid', stripe_session = session_
    where code = code_ and status = 'pending';
  return found;
end $$;
revoke all on function public.fk_voucher_paid(text, text) from public, anon, authenticated;
grant execute on function public.fk_voucher_paid(text, text) to service_role;

-- Mama wpisuje kod bonu w Portfelu: kwota trafia do jej portfela.
create or replace function private.fk_redeem_voucher(code_ text) returns numeric
language plpgsql security definer set search_path = ''
as $$
declare v public.fk_vouchers; uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'Zaloguj się ponownie.'; end if;
  select * into v from public.fk_vouchers where code = upper(trim(code_)) for update;
  if v.code is null then raise exception 'Nie ma takiego bonu. Sprawdź kod.'; end if;
  if v.status = 'pending' then raise exception 'Ten bon nie jest jeszcze opłacony.'; end if;
  if v.status = 'redeemed' then raise exception 'Ten bon został już wykorzystany.'; end if;
  perform private.fk_wallet_add(uid, v.amount_pln, 'bonus', 'voucher:' || v.code, 'Bon prezentowy ' || v.code);
  update public.fk_vouchers set status = 'redeemed', redeemed_by = uid, redeemed_at = now() where code = v.code;
  return v.amount_pln;
end $$;
grant execute on function private.fk_redeem_voucher(text) to authenticated;
create or replace function public.fk_redeem_voucher(code_ text) returns numeric
language sql security invoker set search_path = ''
as $$ select private.fk_redeem_voucher(code_) $$;
grant execute on function public.fk_redeem_voucher(text) to authenticated;
