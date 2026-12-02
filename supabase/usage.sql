-- Superadmin cost counter: every AI call (image or text) with its estimated cost.
-- Run after schema.sql.

create table if not exists public.fk_admins (
  email text primary key
);
-- No policies: rows are added only in the SQL Editor.
alter table public.fk_admins enable row level security;

create table if not exists public.fk_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  user_email text not null default '',
  kid_id uuid,
  kid_name text,
  project_id uuid,
  page_id uuid,
  kind text not null,
  provider text not null,
  model text not null,
  purpose text not null default '',
  input_tokens int not null default 0,
  output_tokens int not null default 0,
  cost_usd numeric(12,6) not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists fk_usage_created_idx on public.fk_usage (created_at desc);
create index if not exists fk_usage_user_idx on public.fk_usage (user_id);
alter table public.fk_usage enable row level security;

create schema if not exists private;
create or replace function private.fk_is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.fk_admins a where lower(a.email) = lower((select auth.jwt() ->> 'email'))) $$;
grant usage on schema private to authenticated;
grant execute on function private.fk_is_admin() to authenticated;

-- Called by the app: is the logged-in user a superadmin?
create or replace function public.fk_is_admin() returns boolean
language sql stable security invoker set search_path = ''
as $$ select private.fk_is_admin() $$;
grant execute on function public.fk_is_admin() to authenticated;

create policy "fk usage insert own" on public.fk_usage for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "fk usage read own or admin" on public.fk_usage for select to authenticated
  using ((select auth.uid()) = user_id or (select private.fk_is_admin()));

-- Make someone superadmin (SQL Editor):
-- insert into public.fk_admins (email) values ('twoj@email.pl');
