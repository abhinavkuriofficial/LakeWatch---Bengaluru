-- =====================================================================
-- Stage 6 additions: real lake outlines and satellite before/after crops.
-- Paste into Supabase > SQL Editor > New query > Run. Safe to run again.
-- =====================================================================

-- Satellite crops are stored per year in lake_images.
alter table public.lake_images add column if not exists year int;
create unique index if not exists lake_images_sentinel_year
  on public.lake_images (lake_id, year) where source = 'sentinel';

-- Lets the app read a lake's outline as GeoJSON:  select=...,geom_geojson
create or replace function public.geom_geojson(l public.lakes)
returns json
language sql
stable
set search_path = ''
as $$
  select extensions.st_asgeojson(l.geom, 6)::json;
$$;
grant execute on function public.geom_geojson(public.lakes) to anon, authenticated;

-- The pipeline's loader uses the service_role key (on your computer only).
-- New Supabase projects need these grants spelled out.
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
