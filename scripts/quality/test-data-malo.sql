-- Simulation TEST pour le compte formateur de Malo (Beta, 21/12/2026).
-- Tout est marqué « TEST » et utilise des identifiants réservés (990000001…) ou des clés « test-malo- ».
-- Suppression complète : voir test-data-malo-cleanup.sql.
begin;
do $$
declare
  malo integer;
  n integer;
begin
  select count(*), min(trainer_id) into n, malo from public.hub_trainer_profiles
    where display_name ilike 'malo%' or preferred_name ilike 'malo%';
  if n <> 1 then raise exception 'Profil Malo introuvable ou ambigu (% résultat(s))', n; end if;

  insert into public.hub_clients (id, name, hubspot_company_id, source_observed_at)
    values ('hs-company-990000001', 'TEST – Simulation Malo (à supprimer)', null, now());

  insert into public.hub_client_contacts (id, client_id, full_name, job_title, email, phone, deal_contact, source_observed_at)
    values ('hs-contact-990000001', 'hs-company-990000001', 'TEST – Camille Simulation', 'Responsable formation (fictif)', 'camille.simulation@example.invalid', null, true, now());

  -- Mission passée (réalisée).
  insert into public.hub_formations (id, client_id, hubspot_deal_id, title, location, hours, participants, sessions_sold, planned_trainer_label, planned_trainer_id, drive_folder_id, source_observed_at)
    values ('hs-deal-990000001', 'hs-company-990000001', '990000001', 'TEST · IA générative — atelier découverte', 'Lyon', '7 h', 10, 1, 'Malo', malo, null, now());
  insert into public.hub_sessions (source_key, formation_id, date, start_time, end_time, address, status, source_observed_at)
    values ('test-malo-past-1', 'hs-deal-990000001', date '2026-12-15', '09:30', '17:00', 'TEST — 12 rue de la Simulation, 69002 Lyon', 'Réalisée', now());
  insert into public.hub_assignments (id, session_id, trainer_id, status, source)
    select 'test-malo-past-1', id, malo, 'Réalisée', 'hub' from public.hub_sessions where source_key = 'test-malo-past-1';

  -- Mission confirmée à venir (2 sessions en janvier) : son call de cadrage reste « À planifier ».
  insert into public.hub_formations (id, client_id, hubspot_deal_id, title, location, hours, participants, sessions_sold, planned_trainer_label, planned_trainer_id, drive_folder_id, source_observed_at)
    values ('hs-deal-990000002', 'hs-company-990000001', '990000002', 'TEST · Claude pour les équipes — 2 jours', 'Lyon', '14 h', 12, 2, 'Malo', malo, null, now());
  insert into public.hub_sessions (source_key, formation_id, date, start_time, end_time, address, status, source_observed_at)
    values ('test-malo-next-1', 'hs-deal-990000002', date '2027-01-14', '09:30', '17:00', 'TEST — 12 rue de la Simulation, 69002 Lyon', 'Planifiée', now()),
           ('test-malo-next-2', 'hs-deal-990000002', date '2027-01-15', '09:30', '17:00', 'TEST — 12 rue de la Simulation, 69002 Lyon', 'Planifiée', now());
  insert into public.hub_assignments (id, session_id, trainer_id, status, source)
    select replace(source_key, 'test-malo-', 'test-malo-a-'), id, malo, 'Confirmée', 'hub' from public.hub_sessions where source_key in ('test-malo-next-1', 'test-malo-next-2');
end $$;
commit;

select f.title, s.date, s.status as session, a.status as affectation, p.display_name
from public.hub_sessions s
join public.hub_formations f on f.id = s.formation_id
join public.hub_assignments a on a.session_id = s.id
join public.hub_trainer_profiles p on p.trainer_id = a.trainer_id
where s.source_key like 'test-malo-%' order by s.date;
