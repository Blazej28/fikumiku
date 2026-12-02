-- Fikumiku: e-mail reminders before occasions (Christmas, Easter, Mother's Day,
-- a child's birthday). A daily Vercel cron (/api/cron/reminders) reads this table
-- with the service role and sends the mom a link to the ready-made pack.
-- Safe to run more than once. Touches only fk_ tables.
create table if not exists public.fk_reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  email text not null,
  name text not null default '',
  pack_id text not null,                  -- e.g. 'wielkanoc', 'urodziny'
  label text not null default '',         -- birthdays: the child's name
  month smallint check (month between 1 and 12),  -- birthdays only
  day smallint check (day between 1 and 31),
  days_before smallint not null default 10 check (days_before between 1 and 60),
  last_sent date,
  created_at timestamptz not null default now(),
  unique (user_id, pack_id, label)
);
alter table public.fk_reminders enable row level security;
drop policy if exists "fk reminders own" on public.fk_reminders;
create policy "fk reminders own" on public.fk_reminders for all
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
