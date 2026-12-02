import { describe,it,expect } from 'vitest';
import { mapHubSpot,mapNotion,mapDrive,mapAgenda,mapTypeform } from '../src/data/integrations/mappers';
import { externalKey,ownsEntity,IntegrationError } from '../src/data/integrations/contracts';
import { createApiProvider } from '../src/data/providers/api';
import { createDemoProvider } from '../src/data/providers/demo';
import type { BusinessSnapshot,ExternalSource } from '../src/domain/types';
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
