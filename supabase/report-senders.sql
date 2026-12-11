-- =====================================================================
-- Who sent each report: email, IP address and device, for ADMINS ONLY.
-- Run once in Supabase > SQL Editor (safe to run again).
-- =====================================================================

-- 1. Extra columns, filled by the database itself (a visitor cannot fake them).
alter table public.reports add column if not exists sender_ip text;
alter table public.reports add column if not exists sender_device text;

create or replace function public.reports_stamp_sender()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  h json := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json;
begin
  new.user_id := auth.uid();
  new.sender_ip := nullif(trim(split_part(coalesce(h ->> 'cf-connecting-ip', h ->> 'x-forwarded-for', h ->> 'x-real-ip', ''), ',', 1)), '');
  new.sender_device := left(h ->> 'user-agent', 300);
  return new;
end;
$$;

drop trigger if exists reports_stamp_sender on public.reports;
create trigger reports_stamp_sender
  before insert on public.reports
  for each row execute function public.reports_stamp_sender();

-- 2. Hide the new columns from the public: everyone may read only the normal columns.
revoke select on public.reports from anon, authenticated;
grant select (id, lake_id, user_id, photo_path, note, status, created_at, reviewed_at, reviewed_by)
  on public.reports to anon, authenticated;
revoke update (sender_ip, sender_device) on public.reports from authenticated;

-- 3. Admin-only lookup: email (from the login account), IP and device for a list of reports.
create or replace function public.admin_report_senders(report_ids uuid[])
returns table (report_id uuid, email text, display_name text, sender_ip text, sender_device text)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, u.email::text, p.display_name, r.sender_ip, r.sender_device
  from public.reports r
  left join auth.users u on u.id = r.user_id
  left join public.profiles p on p.id = r.user_id
  where public.is_admin() and r.id = any(report_ids);
$$;

revoke all on function public.admin_report_senders(uuid[]) from public, anon;
grant execute on function public.admin_report_senders(uuid[]) to authenticated;
