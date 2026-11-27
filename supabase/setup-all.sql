-- ONE-STEP SETUP: schema.sql + grants.sql + seed.sql. Paste all of this into Supabase SQL Editor and click Run.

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


-- =====================================================================
-- Table permissions for the app's two browser roles.
-- New Supabase projects no longer open new tables to the API
-- automatically, so we grant access explicitly here.
-- Row Level Security (in schema.sql) still decides WHICH rows each
-- person can see or change; these grants only open the door.
-- =====================================================================
grant usage on schema public to anon, authenticated;

-- Everyone (even logged out) may read; RLS limits it to visible / approved rows.
grant select on public.lakes, public.lake_area_history, public.lake_images, public.reports to anon, authenticated;

-- Logged-in people: reports (RLS: only their own, only 'pending'; admins moderate).
grant insert, update, delete on public.reports to authenticated;

-- Admin-only tables (RLS checks is_admin()).
grant insert, update, delete on public.lakes, public.lake_area_history, public.lake_images to authenticated;
grant select, insert, update on public.refresh_requests to authenticated;

-- Profiles: read own; change only display name (role stays admin-controlled).
grant select on public.profiles to authenticated;

grant execute on function public.is_admin() to anon, authenticated;


-- LakeWatch Bengaluru: SAMPLE seed data (12 lakes). Generated from src/data/lakes.ts.
-- Run after schema.sql. Safe to run again: existing rows are updated.

insert into public.lakes (id, name, locality, centroid, area_ha_latest, condition, water_colour, algae_level, turbidity, is_sample, updated_at)
values ('ulsoor', 'Ulsoor Lake', 'Halasuru', extensions.st_setsrid(extensions.st_makepoint(77.6205, 12.9825), 4326), 48.6, 'Fair', 'Greenish Blue', 'Moderate', 'Moderate', true, '2025-11-01')
on conflict (id) do update set name = excluded.name, locality = excluded.locality, centroid = excluded.centroid,
  area_ha_latest = excluded.area_ha_latest, condition = excluded.condition, water_colour = excluded.water_colour,
  algae_level = excluded.algae_level, turbidity = excluded.turbidity, is_sample = excluded.is_sample, updated_at = excluded.updated_at;
insert into public.lake_area_history (lake_id, year, area_ha) values ('ulsoor', 2019, 47.2), ('ulsoor', 2020, 47.9), ('ulsoor', 2021, 48.8), ('ulsoor', 2022, 48.1), ('ulsoor', 2023, 47.6), ('ulsoor', 2024, 48.3), ('ulsoor', 2025, 48.6)
on conflict (lake_id, year) do update set area_ha = excluded.area_ha;

insert into public.lakes (id, name, locality, centroid, area_ha_latest, condition, water_colour, algae_level, turbidity, is_sample, updated_at)
values ('hebbal', 'Hebbal Lake', 'Hebbal', extensions.st_setsrid(extensions.st_makepoint(77.5855, 13.0455), 4326), 58.3, 'Good', 'Blue', 'Low', 'Clear', true, '2025-11-01')
on conflict (id) do update set name = excluded.name, locality = excluded.locality, centroid = excluded.centroid,
  area_ha_latest = excluded.area_ha_latest, condition = excluded.condition, water_colour = excluded.water_colour,
  algae_level = excluded.algae_level, turbidity = excluded.turbidity, is_sample = excluded.is_sample, updated_at = excluded.updated_at;
insert into public.lake_area_history (lake_id, year, area_ha) values ('hebbal', 2019, 52.1), ('hebbal', 2020, 53.4), ('hebbal', 2021, 55), ('hebbal', 2022, 56.2), ('hebbal', 2023, 55.8), ('hebbal', 2024, 54.6), ('hebbal', 2025, 58.3)
on conflict (lake_id, year) do update set area_ha = excluded.area_ha;

insert into public.lakes (id, name, locality, centroid, area_ha_latest, condition, water_colour, algae_level, turbidity, is_sample, updated_at)
values ('sankey', 'Sankey Tank', 'Sadashivanagar', extensions.st_setsrid(extensions.st_makepoint(77.5735, 13.0105), 4326), 14.9, 'Good', 'Blue', 'Low', 'Clear', true, '2025-11-01')
on conflict (id) do update set name = excluded.name, locality = excluded.locality, centroid = excluded.centroid,
  area_ha_latest = excluded.area_ha_latest, condition = excluded.condition, water_colour = excluded.water_colour,
  algae_level = excluded.algae_level, turbidity = excluded.turbidity, is_sample = excluded.is_sample, updated_at = excluded.updated_at;
insert into public.lake_area_history (lake_id, year, area_ha) values ('sankey', 2019, 14.2), ('sankey', 2020, 14.5), ('sankey', 2021, 14.8), ('sankey', 2022, 14.6), ('sankey', 2023, 14.7), ('sankey', 2024, 14.4), ('sankey', 2025, 14.9)
on conflict (lake_id, year) do update set area_ha = excluded.area_ha;

insert into public.lakes (id, name, locality, centroid, area_ha_latest, condition, water_colour, algae_level, turbidity, is_sample, updated_at)
values ('bellandur', 'Bellandur Lake', 'Bellandur', extensions.st_setsrid(extensions.st_makepoint(77.6655, 12.9365), 4326), 338.5, 'Poor', 'Olive/Brown', 'High', 'Murky', true, '2025-11-01')
on conflict (id) do update set name = excluded.name, locality = excluded.locality, centroid = excluded.centroid,
  area_ha_latest = excluded.area_ha_latest, condition = excluded.condition, water_colour = excluded.water_colour,
  algae_level = excluded.algae_level, turbidity = excluded.turbidity, is_sample = excluded.is_sample, updated_at = excluded.updated_at;
insert into public.lake_area_history (lake_id, year, area_ha) values ('bellandur', 2019, 352), ('bellandur', 2020, 349.1), ('bellandur', 2021, 345.6), ('bellandur', 2022, 347.2), ('bellandur', 2023, 342.8), ('bellandur', 2024, 340.3), ('bellandur', 2025, 338.5)
on conflict (lake_id, year) do update set area_ha = excluded.area_ha;

insert into public.lakes (id, name, locality, centroid, area_ha_latest, condition, water_colour, algae_level, turbidity, is_sample, updated_at)
values ('varthur', 'Varthur Lake', 'Varthur', extensions.st_setsrid(extensions.st_makepoint(77.7385, 12.9425), 4326), 171.2, 'Poor', 'Green', 'High', 'Murky', true, '2025-11-01')
on conflict (id) do update set name = excluded.name, locality = excluded.locality, centroid = excluded.centroid,
  area_ha_latest = excluded.area_ha_latest, condition = excluded.condition, water_colour = excluded.water_colour,
  algae_level = excluded.algae_level, turbidity = excluded.turbidity, is_sample = excluded.is_sample, updated_at = excluded.updated_at;
insert into public.lake_area_history (lake_id, year, area_ha) values ('varthur', 2019, 180.4), ('varthur', 2020, 178.9), ('varthur', 2021, 177.5), ('varthur', 2022, 176), ('varthur', 2023, 174.8), ('varthur', 2024, 173.1), ('varthur', 2025, 171.2)
on conflict (lake_id, year) do update set area_ha = excluded.area_ha;

insert into public.lakes (id, name, locality, centroid, area_ha_latest, condition, water_colour, algae_level, turbidity, is_sample, updated_at)
values ('agara', 'Agara Lake', 'HSR Layout', extensions.st_setsrid(extensions.st_makepoint(77.6415, 12.9235), 4326), 36.8, 'Fair', 'Greenish Blue', 'Moderate', 'Moderate', true, '2025-11-01')
on conflict (id) do update set name = excluded.name, locality = excluded.locality, centroid = excluded.centroid,
  area_ha_latest = excluded.area_ha_latest, condition = excluded.condition, water_colour = excluded.water_colour,
  algae_level = excluded.algae_level, turbidity = excluded.turbidity, is_sample = excluded.is_sample, updated_at = excluded.updated_at;
insert into public.lake_area_history (lake_id, year, area_ha) values ('agara', 2019, 34.9), ('agara', 2020, 35.6), ('agara', 2021, 36.2), ('agara', 2022, 36), ('agara', 2023, 35.7), ('agara', 2024, 36.1), ('agara', 2025, 36.8)
on conflict (lake_id, year) do update set area_ha = excluded.area_ha;

insert into public.lakes (id, name, locality, centroid, area_ha_latest, condition, water_colour, algae_level, turbidity, is_sample, updated_at)
values ('madiwala', 'Madiwala Lake', 'BTM Layout', extensions.st_setsrid(extensions.st_makepoint(77.6155, 12.9085), 4326), 102.4, 'Fair', 'Greenish Blue', 'Moderate', 'Moderate', true, '2025-11-01')
on conflict (id) do update set name = excluded.name, locality = excluded.locality, centroid = excluded.centroid,
  area_ha_latest = excluded.area_ha_latest, condition = excluded.condition, water_colour = excluded.water_colour,
  algae_level = excluded.algae_level, turbidity = excluded.turbidity, is_sample = excluded.is_sample, updated_at = excluded.updated_at;
insert into public.lake_area_history (lake_id, year, area_ha) values ('madiwala', 2019, 98.2), ('madiwala', 2020, 99), ('madiwala', 2021, 97.6), ('madiwala', 2022, 96.8), ('madiwala', 2023, 95.1), ('madiwala', 2024, 95.9), ('madiwala', 2025, 102.4)
on conflict (lake_id, year) do update set area_ha = excluded.area_ha;

insert into public.lakes (id, name, locality, centroid, area_ha_latest, condition, water_colour, algae_level, turbidity, is_sample, updated_at)
values ('nagawara', 'Nagawara Lake', 'Nagawara', extensions.st_setsrid(extensions.st_makepoint(77.6185, 13.0425), 4326), 41.7, 'Fair', 'Green', 'Moderate', 'Moderate', true, '2025-11-01')
on conflict (id) do update set name = excluded.name, locality = excluded.locality, centroid = excluded.centroid,
  area_ha_latest = excluded.area_ha_latest, condition = excluded.condition, water_colour = excluded.water_colour,
  algae_level = excluded.algae_level, turbidity = excluded.turbidity, is_sample = excluded.is_sample, updated_at = excluded.updated_at;
insert into public.lake_area_history (lake_id, year, area_ha) values ('nagawara', 2019, 42.5), ('nagawara', 2020, 42.6), ('nagawara', 2021, 42.9), ('nagawara', 2022, 42.1), ('nagawara', 2023, 41.5), ('nagawara', 2024, 41.2), ('nagawara', 2025, 41.7)
on conflict (lake_id, year) do update set area_ha = excluded.area_ha;

insert into public.lakes (id, name, locality, centroid, area_ha_latest, condition, water_colour, algae_level, turbidity, is_sample, updated_at)
values ('jakkur', 'Jakkur Lake', 'Jakkur', extensions.st_setsrid(extensions.st_makepoint(77.6085, 13.0815), 4326), 62.5, 'Good', 'Blue', 'Low', 'Clear', true, '2025-11-01')
on conflict (id) do update set name = excluded.name, locality = excluded.locality, centroid = excluded.centroid,
  area_ha_latest = excluded.area_ha_latest, condition = excluded.condition, water_colour = excluded.water_colour,
  algae_level = excluded.algae_level, turbidity = excluded.turbidity, is_sample = excluded.is_sample, updated_at = excluded.updated_at;
insert into public.lake_area_history (lake_id, year, area_ha) values ('jakkur', 2019, 57.8), ('jakkur', 2020, 58.6), ('jakkur', 2021, 60.1), ('jakkur', 2022, 61), ('jakkur', 2023, 60.4), ('jakkur', 2024, 61.3), ('jakkur', 2025, 62.5)
on conflict (lake_id, year) do update set area_ha = excluded.area_ha;

insert into public.lakes (id, name, locality, centroid, area_ha_latest, condition, water_colour, algae_level, turbidity, is_sample, updated_at)
values ('kaikondrahalli', 'Kaikondrahalli Lake', 'Kasavanahalli', extensions.st_setsrid(extensions.st_makepoint(77.6795, 12.9125), 4326), 18.9, 'Good', 'Blue', 'Low', 'Clear', true, '2025-11-01')
on conflict (id) do update set name = excluded.name, locality = excluded.locality, centroid = excluded.centroid,
  area_ha_latest = excluded.area_ha_latest, condition = excluded.condition, water_colour = excluded.water_colour,
  algae_level = excluded.algae_level, turbidity = excluded.turbidity, is_sample = excluded.is_sample, updated_at = excluded.updated_at;
insert into public.lake_area_history (lake_id, year, area_ha) values ('kaikondrahalli', 2019, 17.6), ('kaikondrahalli', 2020, 17.9), ('kaikondrahalli', 2021, 18.4), ('kaikondrahalli', 2022, 18.2), ('kaikondrahalli', 2023, 18.5), ('kaikondrahalli', 2024, 18.6), ('kaikondrahalli', 2025, 18.9)
on conflict (lake_id, year) do update set area_ha = excluded.area_ha;

insert into public.lakes (id, name, locality, centroid, area_ha_latest, condition, water_colour, algae_level, turbidity, is_sample, updated_at)
values ('lalbagh', 'Lalbagh Lake', 'Lalbagh', extensions.st_setsrid(extensions.st_makepoint(77.5865, 12.9485), 4326), 11.8, 'Good', 'Greenish Blue', 'Low', 'Clear', true, '2025-11-01')
on conflict (id) do update set name = excluded.name, locality = excluded.locality, centroid = excluded.centroid,
  area_ha_latest = excluded.area_ha_latest, condition = excluded.condition, water_colour = excluded.water_colour,
  algae_level = excluded.algae_level, turbidity = excluded.turbidity, is_sample = excluded.is_sample, updated_at = excluded.updated_at;
insert into public.lake_area_history (lake_id, year, area_ha) values ('lalbagh', 2019, 11.1), ('lalbagh', 2020, 11.4), ('lalbagh', 2021, 11.7), ('lalbagh', 2022, 11.5), ('lalbagh', 2023, 11.6), ('lalbagh', 2024, 11.5), ('lalbagh', 2025, 11.8)
on conflict (lake_id, year) do update set area_ha = excluded.area_ha;

insert into public.lakes (id, name, locality, centroid, area_ha_latest, condition, water_colour, algae_level, turbidity, is_sample, updated_at)
values ('hulimavu', 'Hulimavu Lake', 'Hulimavu', extensions.st_setsrid(extensions.st_makepoint(77.6045, 12.8795), 4326), 52.6, 'Fair', 'Green', 'Moderate', 'Moderate', true, '2025-11-01')
on conflict (id) do update set name = excluded.name, locality = excluded.locality, centroid = excluded.centroid,
  area_ha_latest = excluded.area_ha_latest, condition = excluded.condition, water_colour = excluded.water_colour,
  algae_level = excluded.algae_level, turbidity = excluded.turbidity, is_sample = excluded.is_sample, updated_at = excluded.updated_at;
insert into public.lake_area_history (lake_id, year, area_ha) values ('hulimavu', 2019, 53.9), ('hulimavu', 2020, 53.6), ('hulimavu', 2021, 53.4), ('hulimavu', 2022, 53), ('hulimavu', 2023, 52.7), ('hulimavu', 2024, 52.5), ('hulimavu', 2025, 52.6)
on conflict (lake_id, year) do update set area_ha = excluded.area_ha;
