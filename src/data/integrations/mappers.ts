import type { ExternalRecord, EntityKind } from './contracts';
import { IntegrationError, externalKey } from './contracts';
import type { ExternalSource } from '../../domain/types';

/** Normalized inbound contracts, not provider-specific raw API payloads.
 * Real connector field IDs and authorization must be verified before wiring.
 */
export interface HubSpotInput { kind:'client'|'formation'|'session'; name:string; parentExternalId?:string; date?:string }
export interface NotionInput { displayName:string; skills:readonly string[]; active:boolean }
export interface DriveInput { filename:string; mimeType:string; formationExternalId:string; documentKind:'AUDIT'|'CADRAGE'|'PROGRAMME'|'SUPPORT'|'BILANS' }
export interface AgendaInput { trainerExternalId:string; start:string; end:string; status:'free'|'busy' }
export interface TypeformInput { sessionExternalId:string; trainerExternalId?:string; recommendationScore?:number; satisfaction5?:number }
export interface MappedRecord<T> { key:string; source:ExternalSource; kind:EntityKind; externalId:string; updatedAt:string; data:T }
function invalid(field:string):never{throw new IntegrationError('invalid-record','Invalid '+field);}
function requireText(v:unknown,field:string):asserts v is string{if(typeof v!=='string'||!v.trim())invalid(field);}
function requireObject(v:unknown):asserts v is Record<string,unknown>{if(!v||typeof v!=='object'||Array.isArray(v))invalid('payload');}
function validDate(v:unknown):v is string{
 if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;
 const n=Date.parse(v+'T00:00:00Z');return Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===v;
}
function validInstant(v:unknown):v is string{
 return typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.test(v)&&validDate(v.slice(0,10))&&Number.isFinite(Date.parse(v));
}
function wrap<T>(record:ExternalRecord<unknown>,source:ExternalSource,kind:EntityKind,data:T):MappedRecord<T>{
 if(record.source!==source)invalid('source');
 requireText(record.externalId,'externalId');
 if(!validInstant(record.updatedAt))invalid('updatedAt');
 return {key:externalKey(source,kind,record.externalId),source,kind,externalId:record.externalId,updatedAt:record.updatedAt,data};
}
export function mapHubSpot(r:ExternalRecord<HubSpotInput>){
 const p=r.payload;requireObject(p);requireText(p.name,'name');
 if(!['client','formation','session'].includes(p.kind))invalid('kind');
 if(p.kind!=='client')requireText(p.parentExternalId,'parentExternalId');
 if(p.kind==='session'&&!validDate(p.date))invalid('session date');
 if(p.date!==undefined&&!validDate(p.date))invalid('date');
 const data:HubSpotInput={kind:p.kind,name:p.name};
 if(p.kind!=='client'&&p.parentExternalId!==undefined)data.parentExternalId=p.parentExternalId;
 if(p.date!==undefined)data.date=p.date;
 return wrap(r,'hubspot',p.kind,data);
}
export function mapNotion(r:ExternalRecord<NotionInput>){
 const p=r.payload;requireObject(p);requireText(p.displayName,'displayName');
 if(!Array.isArray(p.skills)||p.skills.some(v=>typeof v!=='string'||!v.trim()))invalid('skills');
 if(typeof p.active!=='boolean')invalid('active');
 return wrap(r,'notion','trainer',{displayName:p.displayName,skills:[...p.skills] as string[],active:p.active});
}
export function mapDrive(r:ExternalRecord<DriveInput>){
 const p=r.payload;requireObject(p);requireText(p.filename,'filename');requireText(p.formationExternalId,'formationExternalId');requireText(p.mimeType,'mimeType');
 if(!['AUDIT','CADRAGE','PROGRAMME','SUPPORT','BILANS'].includes(p.documentKind))invalid('documentKind');
 return wrap(r,'drive','deliverable',{filename:p.filename,mimeType:p.mimeType,formationExternalId:p.formationExternalId,documentKind:p.documentKind});
}
export function mapAgenda(r:ExternalRecord<AgendaInput>){
 const p=r.payload;requireObject(p);requireText(p.trainerExternalId,'trainerExternalId');
 if(!validInstant(p.start)||!validInstant(p.end)||Date.parse(p.start)>=Date.parse(p.end))invalid('calendar interval');
 if(p.status!=='free'&&p.status!=='busy')invalid('status');
 return wrap(r,'google-calendar','availability',{trainerExternalId:p.trainerExternalId,start:p.start,end:p.end,status:p.status});
}
export function mapTypeform(r:ExternalRecord<TypeformInput>){
 const p=r.payload;requireObject(p);requireText(p.sessionExternalId,'sessionExternalId');
 if(p.trainerExternalId!==undefined)requireText(p.trainerExternalId,'trainerExternalId');
 for(const [v,max] of [[p.recommendationScore,10],[p.satisfaction5,5]] as const){if(v!==undefined&&(!Number.isFinite(v)||v<0||v>max))invalid('rating scale');}
 const data:TypeformInput={sessionExternalId:p.sessionExternalId};
 if(p.trainerExternalId!==undefined)data.trainerExternalId=p.trainerExternalId;
 if(p.recommendationScore!==undefined)data.recommendationScore=p.recommendationScore;
 if(p.satisfaction5!==undefined)data.satisfaction5=p.satisfaction5;
 return wrap(r,'typeform','rating',data);
}
