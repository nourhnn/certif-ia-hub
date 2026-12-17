-- Company profile and CRM follow-up read from HubSpot, for the AMO client sheet.
-- Kept apart from hub_clients, which an assigned trainer can read: nothing here reaches a trainer.
create table public.hub_client_profiles (
  client_id text primary key references public.hub_clients (id),
  domain text,
  website text,
  linkedin text,
  industry text,
  company_type text,
  founded_year integer check (founded_year is null or founded_year between 1600 and 2100),
  description text check (description is null or length(description) <= 5000),
  -- Two sources disagree in practice; both are kept with their origin, never merged.
  employees_company integer check (employees_company is null or employees_company >= 0),
  employees_declared integer check (employees_declared is null or employees_declared >= 0),
  employees_declared_deal_id text,
  hq_address text,
  hq_postal_code text,
  hq_city text,
  hq_region text,
  hq_country text,
  owner_name text,
  last_activity_at timestamptz,
  last_contacted_at timestamptz,
  hubspot_url text check (hubspot_url is null or hubspot_url like 'https://app.hubspot.com/%'),
  source_observed_at timestamptz not null
);
alter table public.hub_client_profiles enable row level security;
revoke all on public.hub_client_profiles from public, anon, authenticated;
grant select on public.hub_client_profiles to authenticated;
create policy "AMO reads client profiles" on public.hub_client_profiles for select to authenticated
  using ((select public.hub_membership_role()) = 'amo');
