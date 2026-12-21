-- Profile photos of the trainers, kept out of the public repository and bundles.
-- Readable by the AMO and by the trainer it shows; written only by the server role.
create table public.hub_trainer_photos (
  trainer_id integer primary key references public.hub_trainer_profiles (trainer_id),
  mime_type text not null check (mime_type in ('image/webp', 'image/jpeg', 'image/png')),
  data_base64 text not null check (length(data_base64) <= 200000),
  updated_at timestamptz not null default now()
);
alter table public.hub_trainer_photos enable row level security;
revoke all on public.hub_trainer_photos from public, anon, authenticated;
grant select on public.hub_trainer_photos to authenticated;
create policy "Read trainer photo by active membership" on public.hub_trainer_photos for select to authenticated
  using (exists (select 1 from public.hub_memberships as membership
    where membership.user_id = (select auth.uid()) and membership.active
      and (membership.role = 'amo' or (membership.role = 'formateur' and membership.trainer_id = hub_trainer_photos.trainer_id))));
