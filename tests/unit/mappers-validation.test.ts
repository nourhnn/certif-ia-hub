import {describe,it,expect} from 'vitest';
import {mapHubSpot,mapNotion,mapDrive,mapAgenda,mapTypeform} from '../../src/data/integrations/mappers';
import type {ExternalSource} from '../../src/domain/types';
const r=<T>(source:ExternalSource,payload:T,updatedAt='2026-12-03T08:00:00Z')=>({source,payload,externalId:'1',updatedAt});
describe('normalized integration validation',()=>{
 it('rejects invalid calendar dates and ambiguous timestamps',()=>{
 expect(()=>mapHubSpot(r('hubspot',{kind:'session',name:'Demo',parentExternalId:'F1',date:'2026-02-30'}))).toThrow('Invalid session date');
 expect(()=>mapHubSpot(r('hubspot',{kind:'client',name:'Demo'},'2026-12-03'))).toThrow('Invalid updatedAt');
 });
 it('drops unrelated HubSpot and Notion fields',()=>{
 expect(mapHubSpot(r('hubspot',{kind:'client',name:'Demo',privateNotes:'private'})).data).toEqual({kind:'client',name:'Demo'});
 expect(mapNotion(r('notion',{displayName:'Demo',skills:['IA'],active:true,privateNotes:'private'})).data).toEqual({displayName:'Demo',skills:['IA'],active:true});
 });
 it('rejects malformed Notion payloads',()=>{
 expect(()=>mapNotion(r('notion',{displayName:'Demo',skills:null,active:true} as never))).toThrow('Invalid skills');
 expect(()=>mapNotion(r('notion',{displayName:'Demo',skills:[],active:'true'} as never))).toThrow('Invalid active');
 });
 it('rejects unknown Drive document kinds and drops unrelated fields',()=>{
 const p={filename:'demo.pdf',mimeType:'application/pdf',formationExternalId:'F1',documentKind:'AUDIT' as const};
 expect(mapDrive(r('drive',{...p,privateNotes:'private'})).data).toEqual(p);
 expect(()=>mapDrive(r('drive',{...p,documentKind:'OTHER'} as never))).toThrow('Invalid documentKind');
 });
 it('rejects unknown calendar statuses',()=>{
 expect(()=>mapAgenda(r('google-calendar',{trainerExternalId:'T1',start:'2026-12-03T09:00:00Z',end:'2026-12-03T10:00:00Z',status:'unknown'} as never))).toThrow('Invalid status');
 });
 it('drops raw questionnaire answers and rejects malformed trainer IDs',()=>{
 expect(mapTypeform(r('typeform',{sessionExternalId:'S1',recommendationScore:9,rawAnswers:['private']})).data).toEqual({sessionExternalId:'S1',recommendationScore:9});
 expect(()=>mapTypeform(r('typeform',{sessionExternalId:'S1',trainerExternalId:123} as never))).toThrow('Invalid trainerExternalId');
 });
});
