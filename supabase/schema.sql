-- =====================================================================
-- LakeWatch Bengaluru: database setup for Supabase
-- Paste this whole file into Supabase > SQL Editor > New query > Run.
-- It is safe to run more than once.
-- =====================================================================

create extension if not exists postgis with schema extensions;

-- ---------------------------------------------------------------------
-- 1. PROFILES (one row per user; role = 'user' or 'admin')
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'user' check (role in ('user', 'admin')),
  display_name text,
  created_at timestamptz not null default now()
);

-- Create a profile automatically whenever someone signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- True when the person calling is an admin. Used by the security rules below.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- ---------------------------------------------------------------------
-- 2. LAKES and their yearly water area
-- ---------------------------------------------------------------------
create table if not exists public.lakes (
  id text primary key,
  name text not null,
  locality text not null,
  polygon_id text,                                   -- OpenStreetMap way/relation id
  geom extensions.geometry (MultiPolygon, 4326),     -- lake outline (filled by the pipeline)
  centroid extensions.geometry (Point, 4326) not null,
  lng double precision generated always as (extensions.st_x(centroid)) stored,
  lat double precision generated always as (extensions.st_y(centroid)) stored,
  area_ha_latest numeric(10, 2),
  condition text check (condition in ('Good', 'Fair', 'Poor')),
  water_colour text check (water_colour in ('Blue', 'Greenish Blue', 'Green', 'Olive/Brown')),
  algae_level text check (algae_level in ('Low', 'Moderate', 'High')),
  turbidity text check (turbidity in ('Clear', 'Moderate', 'Murky')),
  is_sample boolean not null default true,           -- true until real satellite numbers arrive
  hidden boolean not null default false,             -- admin can hide a lake from the public map
  updated_at timestamptz not null default now()
);

create table if not exists public.lake_area_history (
  lake_id text not null references public.lakes (id) on delete cascade,
  year int not null check (year between 2015 and 2100),
  area_ha numeric(10, 2) not null,
  primary key (lake_id, year)
);

-- ---------------------------------------------------------------------
-- 3. LAKE IMAGES (curated photos and satellite crops)
-- ---------------------------------------------------------------------
create table if not exists public.lake_images (
  id uuid primary key default gen_random_uuid(),
  lake_id text not null references public.lakes (id) on delete cascade,
  source text not null check (source in ('wikimedia', 'user', 'sentinel')),
  url text not null,
  author text,
  licence text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 4. REPORTS from logged-in users (always start as 'pending')
-- ---------------------------------------------------------------------
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  lake_id text not null references public.lakes (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  photo_path text,                                   -- path inside the 'report-photos' bucket
  note text check (char_length(note) <= 500),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users (id)
);
create index if not exists reports_status_idx on public.reports (status, created_at desc);
create index if not exists reports_lake_idx on public.reports (lake_id);

-- ---------------------------------------------------------------------
-- 5. "Refresh satellite data" requests (picked up by the offline pipeline)
-- ---------------------------------------------------------------------
create table if not exists public.refresh_requests (
  id bigint generated always as identity primary key,
  requested_by uuid default auth.uid() references auth.users (id),
  status text not null default 'queued' check (status in ('queued', 'running', 'done', 'failed')),
  created_at timestamptz not null default now()
);

-- =====================================================================
-- ROW LEVEL SECURITY
-- Public: read approved content. Users: write only their own rows.
-- Admin: read and write everything.
-- =====================================================================
alter table public.profiles enable row level security;
alter table public.lakes enable row level security;
alter table public.lake_area_history enable row level security;
alter table public.lake_images enable row level security;
alter table public.reports enable row level security;
alter table public.refresh_requests enable row level security;

-- profiles
drop policy if exists "profiles: read own or admin" on public.profiles;
create policy "profiles: read own or admin" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_admin());
drop policy if exists "profiles: update own name" on public.profiles;
create policy "profiles: update own name" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
drop policy if exists "profiles: admin all" on public.profiles;
create policy "profiles: admin all" on public.profiles
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
-- Users may only change their display name, never their own role.
revoke update on public.profiles from authenticated;
grant update (display_name) on public.profiles to authenticated;

-- lakes
drop policy if exists "lakes: public read visible" on public.lakes;
create policy "lakes: public read visible" on public.lakes
  for select to anon, authenticated using (not hidden or public.is_admin());
drop policy if exists "lakes: admin write" on public.lakes;
create policy "lakes: admin write" on public.lakes
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- lake_area_history
drop policy if exists "history: public read" on public.lake_area_history;
create policy "history: public read" on public.lake_area_history
  for select to anon, authenticated using (true);
drop policy if exists "history: admin write" on public.lake_area_history;
create policy "history: admin write" on public.lake_area_history
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- lake_images
drop policy if exists "images: public read approved" on public.lake_images;
create policy "images: public read approved" on public.lake_images
  for select to anon, authenticated using (status = 'approved' or public.is_admin());
drop policy if exists "images: admin write" on public.lake_images;
create policy "images: admin write" on public.lake_images
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- reports
drop policy if exists "reports: read approved, own, or admin" on public.reports;
create policy "reports: read approved, own, or admin" on public.reports
  for select to anon, authenticated
  using (status = 'approved' or user_id = auth.uid() or public.is_admin());
drop policy if exists "reports: users add own pending" on public.reports;
create policy "reports: users add own pending" on public.reports
  for insert to authenticated
  with check (user_id = auth.uid() and status = 'pending' and reviewed_at is null and reviewed_by is null);
drop policy if exists "reports: admin moderate" on public.reports;
create policy "reports: admin moderate" on public.reports
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "reports: admin delete" on public.reports;
create policy "reports: admin delete" on public.reports
  for delete to authenticated using (public.is_admin());

-- refresh_requests
drop policy if exists "refresh: admin only" on public.refresh_requests;
create policy "refresh: admin only" on public.refresh_requests
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- =====================================================================
-- STORAGE: private bucket for report photos (max 5 MB, images only)
-- Files live at  report-photos/<user id>/<random>.jpg
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('report-photos', 'report-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "report photos: users upload to own folder" on storage.objects;
create policy "report photos: users upload to own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'report-photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "report photos: read own, approved, or admin" on storage.objects;
create policy "report photos: read own, approved, or admin" on storage.objects
  for select to anon, authenticated
  using (
    bucket_id = 'report-photos'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_admin()
      or exists (select 1 from public.reports r where r.photo_path = storage.objects.name and r.status = 'approved')
    )
  );

drop policy if exists "report photos: admin delete" on storage.objects;
create policy "report photos: admin delete" on storage.objects
  for delete to authenticated using (bucket_id = 'report-photos' and public.is_admin());
