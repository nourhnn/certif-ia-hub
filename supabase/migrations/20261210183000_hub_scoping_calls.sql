-- Scoping call outcome recorded by the AMO, including a call held outside the Hub.
-- One row per formation. Written only by the server after an AMO check; read by the AMO.
create table public.hub_scoping_calls (
  formation_id text primary key references public.hub_formations (id),
  status text not null check (status = 'done'),
  done_on date not null check (done_on >= date '2024-01-01'),
  outside_hub boolean not null default true,
  recorded_by uuid not null,
  recorded_at timestamptz not null default now()
);
alter table public.hub_scoping_calls enable row level security;
revoke all on public.hub_scoping_calls from public, anon, authenticated;
grant select on public.hub_scoping_calls to authenticated;
create policy "AMO reads scoping calls" on public.hub_scoping_calls for select to authenticated
  using ((select public.hub_membership_role()) = 'amo');
