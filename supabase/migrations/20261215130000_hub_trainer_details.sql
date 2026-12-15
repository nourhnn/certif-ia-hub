-- Trainer details read from the Notion referential "Formateurs du Hub".
-- Professional profile: readable by the AMO and by the trainer it describes.
create table public.hub_trainer_professional (
  trainer_id integer primary key references public.hub_trainer_profiles (trainer_id),
  career text check (career is null or length(career) <= 4000),
  education text check (education is null or length(education) <= 4000),
  expertise text check (expertise is null or length(expertise) <= 4000),
  achievements text check (achievements is null or length(achievements) <= 4000),
  linkedin text check (linkedin is null or linkedin like 'https://%'),
  verticals text[] not null default '{}',
  source_observed_at timestamptz not null
);
alter table public.hub_trainer_professional enable row level security;
revoke all on public.hub_trainer_professional from public, anon, authenticated;
grant select on public.hub_trainer_professional to authenticated;
create policy "Read trainer professional profile by active membership" on public.hub_trainer_professional for select to authenticated
  using (exists (select 1 from public.hub_memberships as membership
    where membership.user_id = (select auth.uid()) and membership.active
      and (membership.role = 'amo' or (membership.role = 'formateur' and membership.trainer_id = hub_trainer_professional.trainer_id))));

-- Staffing data: coordinates, rate, status and historical indicators. AMO only, never the trainer.
create table public.hub_trainer_internal (
  trainer_id integer primary key references public.hub_trainer_profiles (trainer_id),
  status_q1 text,
  email text,
  phone text,
  daily_rate_ttc numeric check (daily_rate_ttc is null or daily_rate_ttc >= 0),
  provenance text,
  staffing_notes text check (staffing_notes is null or length(staffing_notes) <= 4000),
  decision_q1 text check (decision_q1 is null or length(decision_q1) <= 4000),
  to_confirm text check (to_confirm is null or length(to_confirm) <= 4000),
  -- Historical figures as written in the Q4 register; never converted into Hub indicators.
  historic_rank text,
  historic_missions integer check (historic_missions is null or historic_missions >= 0),
  historic_note numeric,
  source_observed_at timestamptz not null
);
alter table public.hub_trainer_internal enable row level security;
revoke all on public.hub_trainer_internal from public, anon, authenticated;
grant select on public.hub_trainer_internal to authenticated;
create policy "AMO reads trainer staffing data" on public.hub_trainer_internal for select to authenticated
  using ((select public.hub_membership_role()) = 'amo');
