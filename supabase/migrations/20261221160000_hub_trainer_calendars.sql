-- Google Agenda of a trainer, shared as free/busy only with the Hub service account.
-- One calendar per trainer. Only the server reads and writes this table (secret key):
-- browsers get busy windows through /api/beta/calendar, never the address or event content.
create table public.hub_trainer_calendars (
  trainer_id integer primary key references public.hub_trainer_profiles (trainer_id),
  calendar_id text not null check (length(calendar_id) between 3 and 254 and calendar_id ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  status text not null default 'connected' check (status in ('connected', 'not-shared', 'error')),
  checked_at timestamptz not null default now(),
  connected_by uuid not null,
  updated_at timestamptz not null default now()
);
alter table public.hub_trainer_calendars enable row level security;
revoke all on public.hub_trainer_calendars from public, anon, authenticated;
