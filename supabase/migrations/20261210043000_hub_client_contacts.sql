-- Client interlocutors from HubSpot (contacts associated with the company or the deal).
-- Personal data: AMO only. Sharing a contact with the assigned trainer is a later, explicit decision.
create table public.hub_client_contacts (
  id text primary key check (id ~ '^hs-contact-[0-9]+$'),
  client_id text not null references public.hub_clients (id),
  full_name text not null check (length(btrim(full_name)) > 0),
  job_title text,
  email text,
  phone text,
  -- Contact associated with at least one deal of this client in HubSpot.
  deal_contact boolean not null default false,
  source_observed_at timestamptz not null
);
alter table public.hub_client_contacts enable row level security;
revoke all on public.hub_client_contacts from public, anon, authenticated;
grant select on public.hub_client_contacts to authenticated;
create policy "AMO reads client contacts" on public.hub_client_contacts for select to authenticated
  using ((select public.hub_membership_role()) = 'amo');
