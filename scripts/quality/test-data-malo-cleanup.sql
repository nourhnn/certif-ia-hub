-- Supprime toute la simulation TEST du compte de Malo (voir test-data-malo.sql).
begin;
delete from public.hub_deliverable_versions where deliverable_id in (select id from public.hub_deliverables where formation_id in ('hs-deal-990000001', 'hs-deal-990000002'));
delete from public.hub_deliverables where formation_id in ('hs-deal-990000001', 'hs-deal-990000002');
delete from public.hub_evaluations where client_id = 'hs-company-990000001' or session_id in (select id from public.hub_sessions where source_key like 'test-malo-%');
delete from public.hub_documents where formation_id in ('hs-deal-990000001', 'hs-deal-990000002');
delete from public.hub_session_folders where session_id in (select id from public.hub_sessions where source_key like 'test-malo-%');
delete from public.hub_scoping_calls where formation_id in ('hs-deal-990000001', 'hs-deal-990000002');
delete from public.hub_assignments where session_id in (select id from public.hub_sessions where source_key like 'test-malo-%');
delete from public.hub_sessions where source_key like 'test-malo-%';
delete from public.hub_formations where id in ('hs-deal-990000001', 'hs-deal-990000002');
delete from public.hub_client_contacts where id = 'hs-contact-990000001';
delete from public.hub_client_profiles where client_id = 'hs-company-990000001';
delete from public.hub_clients where id = 'hs-company-990000001';
commit;
