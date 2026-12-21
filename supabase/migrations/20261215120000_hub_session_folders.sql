-- A Drive sub-folder dedicated to one session (one deal, several teams: IRTS).
-- Written by the server after an AMO validation; read by the AMO only.
create table public.hub_session_folders (
  session_id bigint primary key references public.hub_sessions (id),
  folder_id text not null unique check (folder_id ~ '^[A-Za-z0-9_-]{10,}$'),
  confirmed_by uuid not null,
  confirmed_at timestamptz not null default now()
);
alter table public.hub_session_folders enable row level security;
revoke all on public.hub_session_folders from public, anon, authenticated;
grant select on public.hub_session_folders to authenticated;
create policy "AMO reads session folders" on public.hub_session_folders for select to authenticated
  using ((select public.hub_membership_role()) = 'amo');
