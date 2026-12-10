-- =====================================================================
-- LakeWatch Bengaluru: "Alert me" email sign-ups (public warnings, stage 1)
-- Paste this whole file into Supabase > SQL Editor > New query > Run.
-- Run it AFTER setup-all.sql. It is safe to run more than once.
--
-- Who can do what:
--   * Anyone (even logged out) can ADD a sign-up.
--   * Nobody can READ, change or delete sign-ups from the website, except admins.
--     So one visitor can never see another visitor's email.
-- =====================================================================

create table if not exists public.lake_alert_signups (
  id uuid primary key default gen_random_uuid(),
  lake_id text not null references public.lakes (id) on delete cascade,
  email text not null check (char_length(email) <= 254 and email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  lang text not null default 'en' check (lang in ('en', 'hi', 'kn')),
  -- The lake's status when the person signed up; stage 2 emails them when it gets worse.
  status_at_signup text check (status_at_signup in ('safe', 'caution', 'danger')),
  last_alerted_status text check (last_alerted_status in ('safe', 'caution', 'danger')),
  last_alerted_at timestamptz,
  -- Secret link token for "unsubscribe" in stage 2 emails.
  unsubscribe_token uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now()
);

-- One sign-up per email per lake.
create unique index if not exists lake_alert_signups_lake_email on public.lake_alert_signups (lake_id, lower(email));

alter table public.lake_alert_signups enable row level security;

drop policy if exists "alerts: anyone can sign up" on public.lake_alert_signups;
create policy "alerts: anyone can sign up" on public.lake_alert_signups
  for insert to anon, authenticated with check (true);

drop policy if exists "alerts: admin all" on public.lake_alert_signups;
create policy "alerts: admin all" on public.lake_alert_signups
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Visitors may fill in only these four columns (not the token or alert history).
revoke all on public.lake_alert_signups from anon, authenticated;
grant insert (lake_id, email, lang, status_at_signup) on public.lake_alert_signups to anon, authenticated;
-- Admins (checked by RLS above) can read and manage the list.
grant select, update, delete on public.lake_alert_signups to authenticated;
-- The daily email job (pipeline/send_alerts.py) logs in with the secret service_role key.
-- New Supabase projects don't open tables to it automatically, so allow it here.
grant select, insert, update, delete on public.lake_alert_signups to service_role;
