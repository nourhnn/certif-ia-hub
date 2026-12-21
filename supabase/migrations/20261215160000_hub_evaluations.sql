-- Participant evaluations imported from Typeform (NPS and end-of-training forms), AMO only.
-- Validated with Nour (15 Dec 2026): scores, date, client and open answers without the participant's
-- name or email; an answer is tied to a session by client + date, an ambiguous one is left to the AMO.
create table public.hub_evaluations (
  id text primary key check (id ~ '^tf-[A-Za-z0-9]+-[A-Za-z0-9]+$'),
  form_id text not null,
  kind text not null check (kind in ('nps', 'fin-de-formation')),
  submitted_at timestamptz not null,
  client_label text check (client_label is null or length(client_label) <= 200),
  client_id text references public.hub_clients (id),
  session_id bigint references public.hub_sessions (id),
  match text not null check (match in ('auto', 'amo', 'ambiguous', 'unmatched', 'unknown-client')),
  -- NPS form: 1..10 recommendation. End-of-training form: 1..5 rating.
  recommendation numeric check (recommendation is null or recommendation between 0 and 10),
  rating5 numeric check (rating5 is null or rating5 between 0 and 5),
  comments jsonb not null default '{}'::jsonb,
  source_observed_at timestamptz not null
);
create index hub_evaluations_session_idx on public.hub_evaluations (session_id);
alter table public.hub_evaluations enable row level security;
revoke all on public.hub_evaluations from public, anon, authenticated;
grant select on public.hub_evaluations to authenticated;
create policy "AMO reads evaluations" on public.hub_evaluations for select to authenticated
  using ((select public.hub_membership_role()) = 'amo');
