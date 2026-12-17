create table public.hub_memberships (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null,
  trainer_id integer unique,
  active boolean not null default false,
  constraint hub_membership_role check (
    (role = 'amo' and trainer_id is null)
    or (role = 'formateur' and trainer_id is not null and trainer_id > 0)
  )
);

alter table public.hub_memberships enable row level security;
revoke all on public.hub_memberships from public, anon, authenticated;
grant select on public.hub_memberships to authenticated;

create policy "Read own active Hub membership"
  on public.hub_memberships for select to authenticated
  using (active and user_id = (select auth.uid()));

insert into storage.buckets (id, name, public)
values ('certif-ia-hub-beta', 'certif-ia-hub-beta', false);

-- Also blocks access granted by any broader permissive policy on the project.
-- Future file commands must authorize each operation before using server privileges.
create policy "Reserve Hub beta files for authorized server operations"
  on storage.objects as restrictive for all to anon, authenticated
  using (bucket_id <> 'certif-ia-hub-beta')
  with check (bucket_id <> 'certif-ia-hub-beta');
