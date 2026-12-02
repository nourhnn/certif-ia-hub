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
function requireText(v:unknown,field:string):asserts v is string{if(typeof v!=='string'||!v.trim())throw new IntegrationError('invalid-record','Missing '+field);}
function wrap<T>(record:ExternalRecord<T>,source:ExternalSource,kind:EntityKind,data:T):MappedRecord<T>{
 if(record.source!==source)throw new IntegrationError('invalid-record','Unexpected source');
 requireText(record.externalId,'externalId');
 if(!Number.isFinite(Date.parse(record.updatedAt)))throw new IntegrationError('invalid-record','Invalid updatedAt');
 return {key:externalKey(source,kind,record.externalId),source,kind,externalId:record.externalId,updatedAt:record.updatedAt,data};
}
export function mapHubSpot(r:ExternalRecord<HubSpotInput>){const p=r.payload;requireText(p.name,'name');if(p.kind!=='client')requireText(p.parentExternalId,'parentExternalId');if(p.kind==='session'&&(!p.date||!/^\d{4}-\d{2}-\d{2}$/.test(p.date)))throw new IntegrationError('invalid-record','Invalid session date');return wrap(r,'hubspot',p.kind,{...p});}
export function mapNotion(r:ExternalRecord<NotionInput>){requireText(r.payload.displayName,'displayName');return wrap(r,'notion','trainer',{...r.payload,skills:[...r.payload.skills]});}
export function mapDrive(r:ExternalRecord<DriveInput>){requireText(r.payload.filename,'filename');requireText(r.payload.formationExternalId,'formationExternalId');return wrap(r,'drive','deliverable',{...r.payload});}
export function mapAgenda(r:ExternalRecord<AgendaInput>){const p=r.payload;requireText(p.trainerExternalId,'trainerExternalId');if(!Number.isFinite(Date.parse(p.start))||!Number.isFinite(Date.parse(p.end))||Date.parse(p.start)>=Date.parse(p.end))throw new IntegrationError('invalid-record','Invalid calendar interval');return wrap(r,'google-calendar','availability',{trainerExternalId:p.trainerExternalId,start:p.start,end:p.end,status:p.status});}
export function mapTypeform(r:ExternalRecord<TypeformInput>){const p=r.payload;requireText(p.sessionExternalId,'sessionExternalId');for(const [v,max] of [[p.recommendationScore,10],[p.satisfaction5,5]] as const){if(v!==undefined&&(!Number.isFinite(v)||v<0||v>max))throw new IntegrationError('invalid-record','Rating outside scale');}return wrap(r,'typeform','rating',{...p});}
