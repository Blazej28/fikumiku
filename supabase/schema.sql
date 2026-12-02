-- Fikumiku database schema. Run once in Supabase → SQL Editor.
-- Tables use the fk_ prefix so they can live next to other apps' tables.

create table if not exists public.fk_kids (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  age_group text not null default 'przedszkolak',
  avatar text not null default '🦄',
  color text not null default '#ffb703',
  daily_limit int not null default 10,
  created_at timestamptz not null default now()
);

create table if not exists public.fk_projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  kid_id uuid references public.fk_kids on delete set null,
  title text not null,
  theme text not null,
  style_id text not null,
  age_group text not null,
  format text not null default 'a4',
  options jsonb not null default '{}'::jsonb,
  source text not null default 'panel',
  created_at timestamptz not null default now()
);

create table if not exists public.fk_pages (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.fk_projects on delete cascade,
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

create index if not exists fk_projects_user_idx on public.fk_projects (user_id, created_at desc);
create index if not exists fk_projects_kid_idx on public.fk_projects (kid_id);
create index if not exists fk_pages_project_idx on public.fk_pages (project_id, position);
create index if not exists fk_kids_user_idx on public.fk_kids (user_id);
create index if not exists fk_pages_user_idx on public.fk_pages (user_id);

alter table public.fk_kids enable row level security;
alter table public.fk_projects enable row level security;
alter table public.fk_pages enable row level security;

-- Every parent sees and changes only their own rows.
create policy "fk own kids" on public.fk_kids for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "fk own projects" on public.fk_projects for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "fk own pages" on public.fk_pages for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Private bucket for drawings; files live under <user id>/...
insert into storage.buckets (id, name, public) values ('fikumiku-obrazki', 'fikumiku-obrazki', false)
  on conflict (id) do nothing;

create policy "fk own images read" on storage.objects for select to authenticated
  using (bucket_id = 'fikumiku-obrazki' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "fk own images insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'fikumiku-obrazki' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "fk own images update" on storage.objects for update to authenticated
  using (bucket_id = 'fikumiku-obrazki' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "fk own images delete" on storage.objects for delete to authenticated
  using (bucket_id = 'fikumiku-obrazki' and (storage.foldername(name))[1] = (select auth.uid())::text);
