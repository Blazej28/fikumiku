-- Fikumiku database schema. Run once in Supabase → SQL Editor.

create table if not exists public.kids (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  age_group text not null default 'przedszkolak',
  avatar text not null default '🦄',
  color text not null default '#ffb703',
  daily_limit int not null default 10,
  created_at timestamptz not null default now()
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  kid_id uuid references public.kids on delete set null,
  title text not null,
  theme text not null,
  style_id text not null,
  age_group text not null,
  format text not null default 'a4',
  options jsonb not null default '{}'::jsonb,
  source text not null default 'panel',
  created_at timestamptz not null default now()
);

create table if not exists public.pages (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  position int not null,
  scene text not null,
  prompt_en text,
  status text not null default 'pending',
  image_path text,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists projects_user_idx on public.projects (user_id, created_at desc);
create index if not exists projects_kid_idx on public.projects (kid_id);
create index if not exists pages_project_idx on public.pages (project_id, position);

alter table public.kids enable row level security;
alter table public.projects enable row level security;
alter table public.pages enable row level security;

-- Every parent sees and changes only their own rows.
create policy "own kids" on public.kids for all
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own projects" on public.projects for all
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own pages" on public.pages for all
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Private bucket for drawings; files live under <user id>/...
insert into storage.buckets (id, name, public) values ('obrazki', 'obrazki', false)
  on conflict (id) do nothing;

create policy "own images read" on storage.objects for select
  using (bucket_id = 'obrazki' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own images insert" on storage.objects for insert
  with check (bucket_id = 'obrazki' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own images update" on storage.objects for update
  using (bucket_id = 'obrazki' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own images delete" on storage.objects for delete
  using (bucket_id = 'obrazki' and (storage.foldername(name))[1] = (select auth.uid())::text);
