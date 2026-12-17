-- Isolation checks for the operational projection. Fictional identities only. Fails on the first error.
\set ON_ERROR_STOP on
insert into auth.users values
 ('00000000-0000-4000-8000-0000000000a1','amo@example.test',now()),
 ('00000000-0000-4000-8000-0000000000f1','alpha@example.test',now()),
 ('00000000-0000-4000-8000-0000000000f2','beta@example.test',now()),
 ('00000000-0000-4000-8000-0000000000f3','inactive@example.test',now());
insert into public.hub_trainer_profiles values
 (901,'00000000-0000-4000-8000-000000000901','Alpha Fictif',null,'Actif','Toulouse','{}','{}',now()),
 (902,'00000000-0000-4000-8000-000000000902','Beta Fictive',null,'Actif',null,'{}','{}',now());
insert into public.hub_trainer_professional (trainer_id,career,source_observed_at) values (901,'Parcours fictif A',now()),(902,'Parcours fictif B',now());
insert into public.hub_trainer_internal (trainer_id,email,daily_rate_ttc,source_observed_at) values (901,'alpha@perso.test',900,now()),(902,'beta@perso.test',800,now());
insert into public.hub_memberships values
 ('00000000-0000-4000-8000-0000000000a1','amo',null,true),
 ('00000000-0000-4000-8000-0000000000f1','formateur',901,true),
 ('00000000-0000-4000-8000-0000000000f2','formateur',902,true),
 ('00000000-0000-4000-8000-0000000000f3','formateur',903,false);
insert into public.hub_clients values ('hs-company-1','Client A','1',now()),('hs-company-2','Client B','2',now());
insert into public.hub_formations (id,client_id,hubspot_deal_id,title,planned_trainer_label,planned_trainer_id,drive_folder_id,source_observed_at)
 values ('hs-deal-10','hs-company-1','10','Formation A','Alpha F.',901,'folderA',now()),('hs-deal-20','hs-company-2','20','Formation B',null,null,null,now());
insert into public.hub_sessions (source_key,formation_id,date,start_time,end_time,source_observed_at) overriding system value
 values ('k1','hs-deal-10','2027-01-05','09:30','17:30',now()),('k2','hs-deal-20','2027-01-06',null,null,now());
insert into public.hub_assignments values ('A1',(select id from public.hub_sessions where source_key='k1'),901,'Confirmée','agenda'),
 ('A2',(select id from public.hub_sessions where source_key='k2'),902,'Annulée','agenda');
insert into public.hub_evaluations (id,form_id,kind,submitted_at,match,rating5,source_observed_at) values ('tf-form1-resp1','form1','fin-de-formation',now(),'unknown-client',5,now());
insert into public.hub_scoping_calls (formation_id,status,done_on,recorded_by) values ('hs-deal-10','done','2026-12-01','00000000-0000-4000-8000-0000000000a1');
insert into public.hub_client_profiles (client_id,industry,employees_company,owner_name,source_observed_at) values ('hs-company-1','Conseil',26,'AMO Fictif',now());
insert into public.hub_client_contacts values ('hs-contact-1','hs-company-1','Contact Fictif','Associé','contact@example.test','+33100000000',true,now());
insert into public.hub_documents values
 ('drive-shared','hs-deal-10',null,'PROGRAMME','Programme','application/pdf','shared',now(),true,now()),
 ('drive-private','hs-deal-10',null,'AUDIT','Audit','application/pdf','private',now(),false,now());
insert into public.hub_deliverables values
 ('D-00000000-0000-4000-8000-000000000d01','hs-deal-10',(select id from public.hub_sessions where source_key='k1'),901,'PROGRAMME','Programme','En vérification',null,'00000000-0000-4000-8000-0000000000a1',now()),
 ('D-00000000-0000-4000-8000-000000000d02','hs-deal-20',(select id from public.hub_sessions where source_key='k2'),902,'SUPPORT','Support','À fournir',null,'00000000-0000-4000-8000-0000000000a1',now());
insert into public.hub_deliverable_versions (deliverable_id,number,filename,mime_type,size_bytes,storage_path,submitted_by) values
 ('D-00000000-0000-4000-8000-000000000d01',1,'programme.pdf','application/pdf',10,'deliverables/D-00000000-0000-4000-8000-000000000d01/00000000-0000-4000-8000-0000000000e1','00000000-0000-4000-8000-0000000000f1');
do $$ begin insert into public.hub_deliverable_versions (deliverable_id,number,filename,mime_type,size_bytes,storage_path,submitted_by,status) values
 ('D-00000000-0000-4000-8000-000000000d01',2,'x.pdf','application/pdf',10,'deliverables/D-00000000-0000-4000-8000-000000000d01/00000000-0000-4000-8000-0000000000e2','00000000-0000-4000-8000-0000000000a1','Refusé');
 raise exception 'FAIL refusal without comment accepted'; exception when check_violation then raise notice 'ok refusal requires comment'; end $$;

create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', coalesce(uid,''), false); end $$;
create function pg_temp.expect(label text, actual bigint, expected bigint) returns void language plpgsql as $$
begin if actual is distinct from expected then raise exception 'FAIL %: % (expected %)', label, actual, expected; end if; raise notice 'ok %', label; end $$;

-- AMO sees everything, including internal fields through the AMO view.
select pg_temp.as_user('00000000-0000-4000-8000-0000000000a1'); set role authenticated;
select pg_temp.expect('amo clients',(select count(*) from public.hub_clients),2);
select pg_temp.expect('amo sessions',(select count(*) from public.hub_sessions),2);
select pg_temp.expect('amo documents',(select count(*) from public.hub_documents),2);
do $$ begin update public.hub_formations_amo set title='x'; raise exception 'FAIL amo write through view'; exception when insufficient_privilege then raise notice 'ok amo view write refused'; end $$;
select pg_temp.expect('amo deliverables',(select count(*) from public.hub_deliverables),2);
select pg_temp.expect('amo contacts',(select count(*) from public.hub_client_contacts),1);
select pg_temp.expect('amo client profiles',(select count(*) from public.hub_client_profiles),1);
select pg_temp.expect('amo trainer professional',(select count(*) from public.hub_trainer_professional),2);
select pg_temp.expect('amo trainer internal',(select count(*) from public.hub_trainer_internal),2);
select pg_temp.expect('amo scoping calls',(select count(*) from public.hub_scoping_calls),1);
select pg_temp.expect('amo session folders',(select count(*) from public.hub_session_folders),0);
select pg_temp.expect('amo evaluations',(select count(*) from public.hub_evaluations),1);
do $$ begin delete from public.hub_scoping_calls; raise exception 'FAIL amo deletes from client'; exception when insufficient_privilege then raise notice 'ok amo client write refused'; end $$;
select pg_temp.expect('amo internal fields',(select count(*) from public.hub_formations_amo where drive_folder_id='folderA'),1);
reset role;

-- Trainer 901: only their confirmed mission, its client, and the shared document.
select pg_temp.as_user('00000000-0000-4000-8000-0000000000f1'); set role authenticated;
select pg_temp.expect('alpha sessions',(select count(*) from public.hub_sessions),1);
select pg_temp.expect('alpha formations',(select count(*) from public.hub_formations where id='hs-deal-10'),1);
select pg_temp.expect('alpha other formation',(select count(*) from public.hub_formations where id='hs-deal-20'),0);
select pg_temp.expect('alpha clients',(select count(*) from public.hub_clients),1);
select pg_temp.expect('alpha documents',(select count(*) from public.hub_documents),1);
select pg_temp.expect('alpha amo view',(select count(*) from public.hub_formations_amo),0);
select pg_temp.expect('alpha deliverables',(select count(*) from public.hub_deliverables),1);
select pg_temp.expect('alpha versions',(select count(*) from public.hub_deliverable_versions),1);
do $$ begin update public.hub_deliverables set status='Validé'; raise exception 'FAIL alpha validates'; exception when insufficient_privilege then raise notice 'ok alpha cannot validate'; end $$;
select pg_temp.expect('alpha contacts',(select count(*) from public.hub_client_contacts),0);
select pg_temp.expect('alpha client profiles',(select count(*) from public.hub_client_profiles),0);
select pg_temp.expect('alpha own professional only',(select count(*) from public.hub_trainer_professional where trainer_id=901),1);
select pg_temp.expect('alpha no other professional',(select count(*) from public.hub_trainer_professional where trainer_id<>901),0);
select pg_temp.expect('alpha no internal data, even own',(select count(*) from public.hub_trainer_internal),0);
select pg_temp.expect('alpha scoping calls',(select count(*) from public.hub_scoping_calls),0);
select pg_temp.expect('alpha evaluations',(select count(*) from public.hub_evaluations),0);
do $$ begin insert into public.hub_session_folders (session_id,folder_id,confirmed_by) values (1,'abcdefghijkl','00000000-0000-4000-8000-0000000000a1'); raise exception 'FAIL alpha writes session folder'; exception when insufficient_privilege then raise notice 'ok alpha session folder write refused'; end $$;
do $$ begin insert into public.hub_client_profiles (client_id,source_observed_at) values ('hs-company-2',now()); raise exception 'FAIL alpha writes profile'; exception when insufficient_privilege then raise notice 'ok alpha profile write refused'; end $$;
select pg_temp.expect('alpha aliases',(select count(*) from public.hub_trainer_aliases),0);
do $$ begin perform drive_folder_id from public.hub_formations; raise exception 'FAIL alpha read internal column'; exception when insufficient_privilege then raise notice 'ok alpha internal column refused'; end $$;
do $$ begin insert into public.hub_formations_amo (id,client_id,hubspot_deal_id,title,source_observed_at) values ('hs-deal-99','hs-company-1','99','x',now()); raise exception 'FAIL alpha write through AMO view'; exception when insufficient_privilege then raise notice 'ok alpha view write refused'; end $$;
do $$ begin insert into public.hub_documents values ('drive-x','hs-deal-10',null,'AUTRE','x','x','x',null,true,now()); raise exception 'FAIL alpha write'; exception when insufficient_privilege then raise notice 'ok alpha write refused'; end $$;
reset role;

-- Trainer 902: cancelled assignment grants nothing.
select pg_temp.as_user('00000000-0000-4000-8000-0000000000f2'); set role authenticated;
select pg_temp.expect('beta sessions',(select count(*) from public.hub_sessions),0);
select pg_temp.expect('beta deliverables (cancelled assignment)',(select count(*) from public.hub_deliverables),0);
select pg_temp.expect('beta versions',(select count(*) from public.hub_deliverable_versions),0);
select pg_temp.expect('beta documents',(select count(*) from public.hub_documents),0);
reset role;

-- Inactive membership and anonymous: nothing.
select pg_temp.as_user('00000000-0000-4000-8000-0000000000f3'); set role authenticated;
select pg_temp.expect('inactive sessions',(select count(*) from public.hub_sessions),0);
reset role;
select pg_temp.as_user(null); set role anon;
do $$ begin perform 1 from public.hub_sessions; raise exception 'FAIL anon read'; exception when insufficient_privilege then raise notice 'ok anon refused'; end $$;
reset role;
