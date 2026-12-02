-- Personal photo inboxes: every parent gets an address like kasia-x7k2@fikumiku.studio.
-- Photos sent there come back as coloring pages (see src/lib/inbound.ts).
create table if not exists public.fk_mailboxes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  alias text not null unique check (alias ~ '^[a-z0-9][a-z0-9-]{2,40}$'),
  created_at timestamptz not null default now()
);
alter table public.fk_mailboxes enable row level security;
drop policy if exists "fk mailbox read own" on public.fk_mailboxes;
create policy "fk mailbox read own" on public.fk_mailboxes
  for select using ((select auth.uid()) = user_id);
drop policy if exists "fk mailbox create own" on public.fk_mailboxes;
create policy "fk mailbox create own" on public.fk_mailboxes
  for insert with check ((select auth.uid()) = user_id);

-- Every received e-mail once (Resend may retry a webhook). Only the server (service key) reads it.
create table if not exists public.fk_inbound (
  email_id text primary key,
  user_id uuid references auth.users(id) on delete set null,
  status text not null default 'received',
  detail text,
  created_at timestamptz not null default now()
);
alter table public.fk_inbound enable row level security;
create index if not exists fk_inbound_user_created on public.fk_inbound (user_id, created_at);

-- E-mails a parent sends to other people (invites, PDFs for grandma): used for daily limits.
create table if not exists public.fk_sent_mail (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('invite', 'pdf')),
  to_email text not null,
  created_at timestamptz not null default now()
);
alter table public.fk_sent_mail enable row level security;
create index if not exists fk_sent_mail_user_created on public.fk_sent_mail (user_id, created_at);
drop policy if exists "fk sent mail read own" on public.fk_sent_mail;
create policy "fk sent mail read own" on public.fk_sent_mail
  for select using ((select auth.uid()) = user_id);
drop policy if exists "fk sent mail insert own" on public.fk_sent_mail;
create policy "fk sent mail insert own" on public.fk_sent_mail
  for insert with check ((select auth.uid()) = user_id);
