-- Operational projection of the real-data beta: clients, formations, sessions, assignments,
-- documents, trainer aliases and sync journal. Additive only. Rows are written by server-side
-- imports (secret key, which bypasses RLS); browsers only read, through these policies.

create or replace function public.hub_membership_role()
returns text language sql stable security definer set search_path = '' as $$
  select m.role from public.hub_memberships m where m.user_id = (select auth.uid()) and m.active
$$;
create or replace function public.hub_membership_trainer()
returns integer language sql stable security definer set search_path = '' as $$
  select m.trainer_id from public.hub_memberships m where m.user_id = (select auth.uid()) and m.active and m.role = 'formateur'
$$;
revoke all on function public.hub_membership_role() from public, anon;
revoke all on function public.hub_membership_trainer() from public, anon;
grant execute on function public.hub_membership_role() to authenticated;
grant execute on function public.hub_membership_trainer() to authenticated;

create table public.hub_clients (
  id text primary key check (id ~ '^hs-(company|deal)-[0-9]+$'),
  name text not null check (length(btrim(name)) > 0),
  hubspot_company_id text unique,
  source_observed_at timestamptz not null
);

create table public.hub_formations (
  id text primary key check (id ~ '^hs-deal-[0-9]+$'),
  client_id text not null references public.hub_clients (id),
  hubspot_deal_id text not null unique,
  title text not null,
  location text,
  hours text,
  participants integer check (participants is null or participants >= 0),
  sessions_sold integer check (sessions_sold is null or sessions_sold >= 0),
  -- Name written in HubSpot and its resolution; unresolved stays null, never guessed.
  planned_trainer_label text,
  planned_trainer_id integer references public.hub_trainer_profiles (trainer_id),
  drive_folder_id text,
  source_observed_at timestamptz not null
);

create table public.hub_sessions (
  id bigint generated always as identity primary key,
  source_key text not null unique,
  formation_id text not null references public.hub_formations (id),
  date date not null,
  start_time time,
  end_time time,
  address text,
  status text not null default 'Planifiée' check (status in ('Planifiée', 'Réalisée', 'Annulée')),
  source_observed_at timestamptz not null,
  check (end_time is null or start_time is null or end_time > start_time)
);

create table public.hub_assignments (
  id text primary key,
  session_id bigint not null references public.hub_sessions (id),
  trainer_id integer not null references public.hub_trainer_profiles (trainer_id),
  status text not null check (status in ('Confirmée', 'Réalisée', 'À revalider', 'Annulée', 'Remplacée')),
  source text not null check (source in ('agenda', 'hub')),
  unique (session_id, trainer_id)
);

create table public.hub_documents (
  id text primary key check (id ~ '^drive-[A-Za-z0-9_-]+$'),
  formation_id text not null references public.hub_formations (id),
  session_id bigint references public.hub_sessions (id),
  kind text not null check (kind in ('AUDIT', 'CADRAGE', 'PROGRAMME', 'SUPPORT', 'BILANS', 'AUTRE')),
  title text not null,
  mime_type text not null,
  drive_file_id text not null unique,
  modified_at timestamptz,
  -- Documents stay AMO-only until explicitly shared with the assigned trainer.
  trainer_visible boolean not null default false,
  source_observed_at timestamptz not null
);

-- Validated correspondences between a source spelling and a trainer. AMO only.
create table public.hub_trainer_aliases (
  kind text not null check (kind in ('email', 'hubspot_name')),
  value text not null check (value = lower(btrim(value)) and length(value) > 0),
  trainer_id integer not null references public.hub_trainer_profiles (trainer_id),
  confirmed_by uuid not null references auth.users (id),
  confirmed_at timestamptz not null default now(),
  primary key (kind, value)
);

create table public.hub_sync_runs (
  id bigint generated always as identity primary key,
  source text not null check (source in ('hubspot', 'notion', 'drive', 'google-calendar', 'typeform')),
  scope jsonb not null,
  requested_by uuid references auth.users (id),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status text not null default 'running' check (status in ('running', 'succeeded', 'failed')),
  counts jsonb,
  error_code text
);

do $$ declare t text; begin
  foreach t in array array['hub_clients','hub_formations','hub_sessions','hub_assignments','hub_documents','hub_trainer_aliases','hub_sync_runs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy "AMO reads %s" on public.%I for select to authenticated using ((select public.hub_membership_role()) = ''amo'')', t, t);
  end loop;
end $$;

-- A trainer reads only what an active assignment of their own links them to.
create policy "Trainer reads own assignments" on public.hub_assignments for select to authenticated
  using (trainer_id = (select public.hub_membership_trainer()) and status in ('Confirmée', 'Réalisée', 'À revalider'));
create policy "Trainer reads assigned sessions" on public.hub_sessions for select to authenticated
  using (exists (select 1 from public.hub_assignments a where a.session_id = hub_sessions.id
    and a.trainer_id = (select public.hub_membership_trainer()) and a.status in ('Confirmée', 'Réalisée', 'À revalider')));
create policy "Trainer reads assigned formations" on public.hub_formations for select to authenticated
  using (exists (select 1 from public.hub_sessions s join public.hub_assignments a on a.session_id = s.id
    where s.formation_id = hub_formations.id and a.trainer_id = (select public.hub_membership_trainer())
    and a.status in ('Confirmée', 'Réalisée', 'À revalider')));
create policy "Trainer reads assigned clients" on public.hub_clients for select to authenticated
  using (exists (select 1 from public.hub_formations f join public.hub_sessions s on s.formation_id = f.id
    join public.hub_assignments a on a.session_id = s.id
    where f.client_id = hub_clients.id and a.trainer_id = (select public.hub_membership_trainer())
    and a.status in ('Confirmée', 'Réalisée', 'À revalider')));
create policy "Trainer reads shared documents" on public.hub_documents for select to authenticated
  using (trainer_visible and exists (select 1 from public.hub_sessions s join public.hub_assignments a on a.session_id = s.id
    where s.formation_id = hub_documents.formation_id and (hub_documents.session_id is null or hub_documents.session_id = s.id)
    and a.trainer_id = (select public.hub_membership_trainer()) and a.status in ('Confirmée', 'Réalisée', 'À revalider')));
-- Column-level protection: trainers never receive internal formation fields.
revoke select on public.hub_formations from authenticated;
grant select (id, client_id, title, location, hours, participants, source_observed_at) on public.hub_formations to authenticated;
-- AMO view over all columns. Owned by the migration role, filtered on the caller's AMO membership.
create view public.hub_formations_amo as
  select * from public.hub_formations where (select public.hub_membership_role()) = 'amo';
revoke all on public.hub_formations_amo from public, anon;
grant select on public.hub_formations_amo to authenticated;
