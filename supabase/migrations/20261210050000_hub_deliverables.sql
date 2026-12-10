-- Trainer deliverables and their versions. Files live in the private bucket certif-ia-hub-beta and
-- are only reachable through server-issued, short-lived signed URLs. Writes go through server
-- commands that check the caller's role and assignment; browsers only read through these policies.
create table public.hub_deliverables (
  id text primary key check (id ~ '^D-[0-9a-f-]{36}$'),
  formation_id text not null references public.hub_formations (id),
  session_id bigint not null references public.hub_sessions (id),
  trainer_id integer not null references public.hub_trainer_profiles (trainer_id),
  kind text not null check (kind in ('CADRAGE', 'PROGRAMME', 'SUPPORT', 'BILANS', 'AUTRE')),
  title text not null check (length(btrim(title)) > 0),
  status text not null default 'À fournir' check (status in ('À fournir', 'En vérification', 'Validé', 'Refusé', 'Annulé')),
  due_date date,
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  unique (session_id, trainer_id, kind)
);

create table public.hub_deliverable_versions (
  id uuid primary key default gen_random_uuid(),
  deliverable_id text not null references public.hub_deliverables (id),
  number integer not null check (number > 0),
  filename text not null check (length(btrim(filename)) > 0),
  mime_type text not null,
  size_bytes integer not null check (size_bytes > 0 and size_bytes <= 12582912),
  storage_path text not null unique check (storage_path ~ '^deliverables/D-[0-9a-f-]{36}/[0-9a-f-]{36}$'),
  note text check (note is null or length(note) <= 2000),
  submitted_by uuid not null references auth.users (id),
  submitted_at timestamptz not null default now(),
  status text not null default 'En vérification' check (status in ('En vérification', 'Validé', 'Refusé')),
  decided_by uuid references auth.users (id),
  decided_at timestamptz,
  decision_comment text check (decision_comment is null or length(decision_comment) <= 2000),
  check (status <> 'Refusé' or length(btrim(coalesce(decision_comment, ''))) > 0),
  unique (deliverable_id, number)
);

alter table public.hub_deliverables enable row level security;
alter table public.hub_deliverable_versions enable row level security;
revoke all on public.hub_deliverables, public.hub_deliverable_versions from public, anon, authenticated;
grant select on public.hub_deliverables, public.hub_deliverable_versions to authenticated;

create policy "AMO reads deliverables" on public.hub_deliverables for select to authenticated
  using ((select public.hub_membership_role()) = 'amo');
create policy "Trainer reads own deliverables" on public.hub_deliverables for select to authenticated
  using (trainer_id = (select public.hub_membership_trainer()) and status <> 'Annulé' and exists (
    select 1 from public.hub_assignments a where a.session_id = hub_deliverables.session_id
      and a.trainer_id = hub_deliverables.trainer_id and a.status in ('Confirmée', 'Réalisée', 'À revalider')));
create policy "AMO reads deliverable versions" on public.hub_deliverable_versions for select to authenticated
  using ((select public.hub_membership_role()) = 'amo');
create policy "Trainer reads own deliverable versions" on public.hub_deliverable_versions for select to authenticated
  using (exists (select 1 from public.hub_deliverables d where d.id = hub_deliverable_versions.deliverable_id));
-- The nested select above is itself filtered by the trainer policy on hub_deliverables.
