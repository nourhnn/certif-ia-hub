-- Supabase grants every privilege on new relations to client roles by default. The AMO view is
-- auto-updatable and owned by the migration role, so it must be strictly read-only.
revoke all on public.hub_formations_amo from public, anon, authenticated;
grant select on public.hub_formations_amo to authenticated;
create or replace function public.hub_refuse_write() returns trigger language plpgsql as $$
begin raise exception 'read-only view'; end $$;
create trigger hub_formations_amo_read_only instead of insert or update or delete on public.hub_formations_amo
  for each row execute function public.hub_refuse_write();
