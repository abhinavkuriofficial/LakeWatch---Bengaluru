-- =====================================================================
-- LakeWatch Bengaluru: alert emails, stage 2 ("Unsubscribe" link)
-- Paste this whole file into Supabase > SQL Editor > New query > Run.
-- Run it AFTER alerts.sql. It is safe to run more than once.
--
-- Every alert email has a secret unsubscribe link. Opening it calls this
-- function, which deletes only the one sign-up that owns that secret token.
-- Nobody can read the sign-up list through it.
-- =====================================================================

create or replace function public.unsubscribe_alerts(token uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  removed int;
begin
  delete from public.lake_alert_signups where unsubscribe_token = token;
  get diagnostics removed = row_count;
  return removed > 0;
end;
$$;

revoke all on function public.unsubscribe_alerts(uuid) from public;
grant execute on function public.unsubscribe_alerts(uuid) to anon, authenticated;
