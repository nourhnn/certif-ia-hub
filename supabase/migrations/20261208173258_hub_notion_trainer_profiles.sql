create table public.hub_trainer_profiles (
  trainer_id integer primary key check (trainer_id > 0),
  notion_page_id uuid not null unique,
  display_name text not null check (length(btrim(display_name)) > 0),
  preferred_name text,
  activity text not null check (activity in ('Actif', 'En pause', 'Inactif')),
  city text,
  skills text[] not null default '{}',
  models text[] not null default '{}',
  source_observed_at timestamptz not null
);

alter table public.hub_trainer_profiles enable row level security;
revoke all on public.hub_trainer_profiles from public, anon, authenticated;
grant select on public.hub_trainer_profiles to authenticated;

create policy "Read Hub trainer profiles by active membership"
  on public.hub_trainer_profiles for select to authenticated
  using (
    exists (
      select 1
      from public.hub_memberships as membership
      where membership.user_id = (select auth.uid())
        and membership.active
        and (
          membership.role = 'amo'
          or (membership.role = 'formateur' and membership.trainer_id = hub_trainer_profiles.trainer_id)
        )
    )
  );
