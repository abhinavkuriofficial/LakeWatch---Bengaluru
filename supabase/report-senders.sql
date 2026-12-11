-- =====================================================================
-- Who sent each report (email, IP, device) + an audit log. ADMINS ONLY.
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

-- 3. Audit log: who did what, when, from which IP / device. Admins can read it; nobody can edit it.
create table if not exists public.audit_logs (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  actor_id uuid,
  actor_email text,
  action text not null,
  report_id uuid,
  lake_id text,
  details text,
  ip text,
  device text
);
create index if not exists audit_logs_created_idx on public.audit_logs (created_at desc);
alter table public.audit_logs enable row level security;
drop policy if exists "audit_logs: admin read" on public.audit_logs;
create policy "audit_logs: admin read" on public.audit_logs
  for select to authenticated using (public.is_admin());
revoke all on public.audit_logs from anon, authenticated;
grant select on public.audit_logs to authenticated;

create or replace function public.write_audit(p_action text, p_report uuid, p_lake text, p_details text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  h json := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json;
begin
  insert into public.audit_logs (actor_id, actor_email, action, report_id, lake_id, details, ip, device)
  values (
    auth.uid(),
    auth.jwt() ->> 'email',
    p_action, p_report, p_lake, p_details,
    nullif(trim(split_part(coalesce(h ->> 'cf-connecting-ip', h ->> 'x-forwarded-for', h ->> 'x-real-ip', ''), ',', 1)), ''),
    left(h ->> 'user-agent', 300)
  );
end;
$$;
revoke all on function public.write_audit(text, uuid, text, text) from public, anon, authenticated;

create or replace function public.reports_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform public.write_audit('report_submitted', new.id, new.lake_id, case when new.photo_path is null then 'note only' else 'with photo' end);
  elsif tg_op = 'UPDATE' and new.status is distinct from old.status then
    perform public.write_audit('report_' || new.status, new.id, new.lake_id, 'was ' || old.status);
  elsif tg_op = 'DELETE' then
    perform public.write_audit('report_deleted', old.id, old.lake_id, null);
    return old;
  end if;
  return new;
end;
$$;
drop trigger if exists reports_audit on public.reports;
create trigger reports_audit
  after insert or update or delete on public.reports
  for each row execute function public.reports_audit();

-- 4. Admin-only lookup: email (from the login account), IP and device for a list of reports.
--    Each lookup is itself written to the audit log.
drop function if exists public.admin_report_senders(uuid[]);
create or replace function public.admin_report_senders(report_ids uuid[])
returns table (report_id uuid, email text, display_name text, sender_ip text, sender_device text)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    return;
  end if;
  perform public.write_audit('admin_viewed_senders', null, null, array_length(report_ids, 1) || ' reports');
  return query
    select r.id, u.email::text, p.display_name, r.sender_ip, r.sender_device
    from public.reports r
    left join auth.users u on u.id = r.user_id
    left join public.profiles p on p.id = r.user_id
    where r.id = any(report_ids);
end;
$$;

revoke all on function public.admin_report_senders(uuid[]) from public, anon;
grant execute on function public.admin_report_senders(uuid[]) to authenticated;
