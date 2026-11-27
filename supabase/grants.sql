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
