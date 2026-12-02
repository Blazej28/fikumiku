-- Opłata za activity booki: strona z zadaniami kosztuje ustalony procent ceny kolorowanki
-- (domyślnie 50%). Uruchom po billing.sql. Dotyka tylko tabel fk_ i funkcji fk_ w schemacie private.

-- 1. Cennik: procent ceny kolorowanki za jedną stronę z zadaniami (ustawia superadmin).
alter table public.fk_billing_settings
  add column if not exists puzzle_price_percent numeric(5,2) not null default 50
  check (puzzle_price_percent >= 0 and puzzle_price_percent <= 200);

-- 2. Wpis w liczniku może dotyczyć kilku stron naraz (np. 20 stron nowej książeczki).
alter table public.fk_usage add column if not exists units int not null default 1 check (units >= 1);

-- 3. Cena: 'puzzle' = cena kolorowanki × procent.
create or replace function private.fk_price(cost_usd numeric, kind text) returns numeric
language sql stable security definer set search_path = ''
as $$
  with s as (
    select *,
      case when margin_mode = 'markup' then 1 + margin_percent / 100 else 1 / (1 - margin_percent / 100) end as m,
      (1 + vat_percent / 100) / (1 - fee_percent / 100) as gross
    from public.fk_billing_settings where id = 1
  )
  select round(
    case
      when kind = 'puzzle' then coalesce(s.page_price_pln, s.est_image_cost_usd * s.usd_pln * s.m * s.gross) * s.puzzle_price_percent / 100
      when kind = 'image' and s.page_price_pln is not null then s.page_price_pln
      else cost_usd * s.usd_pln * s.m * s.gross
    end, 4)
  from s
$$;
revoke all on function private.fk_price(numeric, text) from public;

-- 4. Trigger opłat: cena × liczba stron, opis w historii portfela.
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
  price := private.fk_price(new.cost_usd, new.kind) * greatest(coalesce(new.units, 1), 1);
  if coalesce(price, 0) <= 0 then return new; end if;
  update public.fk_wallets set balance_pln = balance_pln - price, updated_at = now()
    where user_id = new.user_id returning * into w;
  insert into public.fk_wallet_tx (user_id, kind, amount_pln, balance_after, usage_id, cost_usd, note)
    values (new.user_id, 'charge', -price, w.balance_pln, new.id, new.cost_usd,
            case
              when new.kind = 'image' then 'Kolorowanka'
              when new.kind = 'puzzle' then 'Activity book · ' || greatest(coalesce(new.units, 1), 1) || ' str.'
              else 'Rozmowa z Fiku'
            end
            || coalesce(' · ' || new.kid_name, ''));
  return new;
end $$;
revoke all on function private.fk_charge_usage() from public;
