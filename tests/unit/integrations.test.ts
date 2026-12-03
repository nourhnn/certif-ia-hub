import { describe,it,expect } from 'vitest';
import { mapHubSpot,mapNotion,mapDrive,mapAgenda,mapTypeform } from '../../src/data/integrations/mappers';
import { externalKey,ownsEntity,IntegrationError } from '../../src/data/integrations/contracts';
import { createApiProvider } from '../../src/data/providers/api';
import { createDemoProvider } from '../../src/data/providers/demo';
import type { BusinessSnapshot,ExternalSource } from '../../src/domain/types';
const record=<T>(source:ExternalSource,payload:T)=>({source,externalId:'test-1',updatedAt:'2026-12-03T08:00:00Z',payload});
const empty:BusinessSnapshot={clients:[],trainers:[],formations:[],sessions:[],proposals:[],assignments:[],deliverables:[],availability:[],ratings:{},trainerFeedback:[]};
describe('integration boundaries',()=>{
 it('keeps source identifiers separate',()=>{expect(externalKey('hubspot','client','1')).not.toBe(externalKey('notion','trainer','1'));expect(ownsEntity('hubspot','client')).toBe(true);expect(ownsEntity('notion','client')).toBe(false);});
 it('maps a client and rejects a session without parent',()=>{expect(mapHubSpot(record('hubspot',{kind:'client',name:'Demo'})).kind).toBe('client');expect(()=>mapHubSpot(record('hubspot',{kind:'session',name:'Demo'}))).toThrow(IntegrationError);});
 it('maps trainer and document',()=>{expect(mapNotion(record('notion',{displayName:'Demo',skills:[],active:true})).kind).toBe('trainer');expect(mapDrive(record('drive',{filename:'audit.pdf',mimeType:'application/pdf',formationExternalId:'F1',documentKind:'AUDIT'})).kind).toBe('deliverable');});
 it('does not expose calendar event titles',()=>{const p={trainerExternalId:'T1',start:'2026-12-03T09:00:00Z',end:'2026-12-03T10:00:00Z',status:'busy' as const,title:'private'};expect(mapAgenda(record('google-calendar',p)).data).not.toHaveProperty('title');expect(()=>mapAgenda(record('google-calendar',{...p,end:p.start}))).toThrow(IntegrationError);});
 it('validates independent rating scales',()=>{expect(mapTypeform(record('typeform',{sessionExternalId:'S1',recommendationScore:9,satisfaction5:4})).data.satisfaction5).toBe(4);expect(()=>mapTypeform(record('typeform',{sessionExternalId:'S1',satisfaction5:6}))).toThrow(IntegrationError);});
 it('provides interchangeable read contracts with injected fake API',async()=>{const data={...empty,clients:[{id:'C1',name:'Demo'}]};const demo=createDemoProvider(()=>data),api=createApiProvider({async readSnapshot(){return data;}});expect(await api.repositories.clients.list()).toEqual(await demo.repositories.clients.list());expect(await api.repositories.clients.get('missing')).toBeUndefined();});
 it('normalizes transport failures without leaking details',async()=>{const api=createApiProvider({async readSnapshot(){throw new Error('private detail');}});await expect(api.snapshot()).rejects.toMatchObject({code:'unavailable',message:'Data service unavailable'});});
});

describe('provider parity on populated repositories',()=>{
 const fixture:BusinessSnapshot={
  clients:[{id:'C1',name:'Client démo'}],
  trainers:[{id:1,name:'Formateur démo',rate:500,city:'Paris',skills:['IA']}],
  formations:[{id:'F1',clientId:'C1',title:'Formation démo',sessionIds:[1],status:'Confirmée'}],
  sessions:[{id:1,formationId:'F1',date:'2027-01-05',start:'09:00',end:'17:00',people:10,required:1,status:'Confirmée'}],
  proposals:[{id:'P1',sessionId:1,trainerId:1,status:'Acceptée',approved:true,sent:true}],
  assignments:[{id:'A1',sessionId:1,trainerId:1,status:'Confirmée',proposalId:'P1'}],
  deliverables:[{id:'D1',formationId:'F1',sessionId:1,type:'AUDIT',owner:'interne',status:'Validé',versions:[]}],
  availability:[{id:'V1',trainerId:1,date:'2027-01-06',status:'Disponible'}],
  ratings:{},trainerFeedback:[]
 };
 const providers=()=>{const data=structuredClone(fixture);return {data,demo:createDemoProvider(()=>data),api:createApiProvider({async readSnapshot(){return data;}})};};
 it('matches full snapshots and all eight list contracts',async()=>{
  const {demo,api}=providers();expect(await api.snapshot()).toEqual(await demo.snapshot());
  for(const key of Object.keys(demo.repositories) as (keyof typeof demo.repositories)[])expect(await api.repositories[key].list()).toEqual(await demo.repositories[key].list());
 });
 it('matches existing and missing IDs on all eight repositories',async()=>{
  const {demo,api}=providers();
  for(const p of [demo,api]){
   expect(await p.repositories.clients.get('C1')).toEqual(fixture.clients[0]);
   expect(await p.repositories.trainers.get(1)).toEqual(fixture.trainers[0]);
   expect(await p.repositories.formations.get('F1')).toEqual(fixture.formations[0]);
   expect(await p.repositories.sessions.get(1)).toEqual(fixture.sessions[0]);
   expect(await p.repositories.proposals.get('P1')).toEqual(fixture.proposals[0]);
   expect(await p.repositories.assignments.get('A1')).toEqual(fixture.assignments[0]);
   expect(await p.repositories.deliverables.get('D1')).toEqual(fixture.deliverables[0]);
   expect(await p.repositories.availability.get('V1')).toEqual(fixture.availability[0]);
   expect(await Promise.all([p.repositories.clients.get('missing'),p.repositories.trainers.get(-1),p.repositories.formations.get('missing'),p.repositories.sessions.get(-1),p.repositories.proposals.get('missing'),p.repositories.assignments.get('missing'),p.repositories.deliverables.get('missing'),p.repositories.availability.get('missing')])).toEqual(Array(8).fill(undefined));
  }
 });
 it('isolates caller mutations from both transports and subsequent reads',async()=>{
  const {data,demo,api}=providers();
  for(const p of [demo,api]){
   const snapshot=await p.snapshot();snapshot.trainers[0].skills.push('Local edit');
   const client=await p.repositories.clients.get('C1');if(!client)throw Error('Missing fixture');client.name='Local edit';
   expect(await p.snapshot()).toEqual(fixture);expect(data).toEqual(fixture);
  }
 });
 it('reads fresh values rather than caching stale snapshots',async()=>{
  const {data,demo,api}=providers();data.clients[0].name='Updated';
  for(const p of [demo,api])expect((await p.repositories.clients.get('C1'))?.name).toBe('Updated');
 });
});
