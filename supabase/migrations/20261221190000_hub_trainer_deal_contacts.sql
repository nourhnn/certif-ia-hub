-- Nour, 21 Dec 2026: the assigned trainer reaches the client's deal contact from the mission sheet.
-- Only contacts linked to a deal (deal_contact), only for clients of the trainer's active assignments.
create policy "Trainer reads deal contacts of assigned clients" on public.hub_client_contacts for select to authenticated
  using (deal_contact and (select public.hub_membership_role()) = 'formateur' and exists (
    select 1 from public.hub_formations f join public.hub_sessions s on s.formation_id = f.id
    join public.hub_assignments a on a.session_id = s.id
    where f.client_id = hub_client_contacts.client_id and a.trainer_id = (select public.hub_membership_trainer())
      and a.status in ('Confirmée', 'Réalisée', 'À revalider')));
