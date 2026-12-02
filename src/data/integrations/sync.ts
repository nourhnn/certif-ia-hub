import type { ExternalSource } from '../../domain/types';
import { IntegrationError, externalKey, ownsEntity } from './contracts';
import type { SourceAdapter, ExternalRecord } from './contracts';
import type { MappedRecord } from './mappers';

export interface SyncEntry { record:MappedRecord<unknown>; locallyModified:boolean }
export type SyncDecision='insert'|'update'|'unchanged'|'stale'|'conflict'|'rejected';
export interface SyncOutcome { key:string; decision:SyncDecision }
export interface SyncState { entries:ReadonlyMap<string,SyncEntry>; outcomes:readonly SyncOutcome[] }

/** Deterministic comparison of JSON payloads; object key order is irrelevant. */
function canonical(value:unknown):string {
 if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';
 if(value!==null&&typeof value==='object')return '{'+Object.entries(value).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,v])=>JSON.stringify(k)+':'+canonical(v)).join(',')+'}';
 return JSON.stringify(value)??'undefined';
}
export function reconcile(records:readonly MappedRecord<unknown>[], current:ReadonlyMap<string,SyncEntry>):SyncState {
 const entries=new Map(current),outcomes:SyncOutcome[]=[];
 for(const record of records){
  const key=externalKey(record.source,record.kind,record.externalId);
  let decision:SyncDecision;
  const previous=entries.get(key);
  const timestamp=Date.parse(record.updatedAt);
  if(!record.externalId.trim()||key!==record.key||!ownsEntity(record.source,record.kind)||!Number.isFinite(timestamp))decision='rejected';
  else if(!previous){entries.set(key,{record:structuredClone(record),locallyModified:false});decision='insert';}
  else {
   const prior=Date.parse(previous.record.updatedAt),equal=canonical(previous.record.data)===canonical(record.data);
   if(timestamp<prior)decision='stale';
   else if(equal){
    decision='unchanged';
    if(timestamp>prior&&!previous.locallyModified)entries.set(key,{record:structuredClone(record),locallyModified:false});
   }
   else if(timestamp===prior||previous.locallyModified)decision='conflict';
   else {entries.set(key,{record:structuredClone(record),locallyModified:false});decision='update';}
  }
  outcomes.push({key,decision});
 }
 return {entries,outcomes};
}
export interface RetryPolicy { maxAttempts:number; baseDelayMs:number; maxDelayMs:number; sleep(ms:number):Promise<void> }
export async function retryRead<T>(read:()=>Promise<T>,policy:RetryPolicy):Promise<T>{
 if(!Number.isInteger(policy.maxAttempts)||policy.maxAttempts<1||!Number.isFinite(policy.baseDelayMs)||policy.baseDelayMs<0||!Number.isFinite(policy.maxDelayMs)||policy.maxDelayMs<policy.baseDelayMs)throw new RangeError('Invalid retry policy');
 for(let attempt=1;;attempt++){
  try{return await read();}catch(e){
   if(!(e instanceof IntegrationError)||!['rate-limited','unavailable'].includes(e.code)||attempt>=policy.maxAttempts)throw e;
   const retryAfter=e.retryAfterSeconds===undefined?0:Math.max(0,e.retryAfterSeconds*1000);
   if(!Number.isFinite(retryAfter)||retryAfter>policy.maxDelayMs)throw e;
   const delay=Math.max(retryAfter,Math.min(policy.maxDelayMs,policy.baseDelayMs*2**(attempt-1)));
   await policy.sleep(delay);
  }
 }
}
export interface ImportResult extends SyncState { nextCursor:string|null; invalidRecords:number }
export async function importPage<T>(adapter:SourceAdapter<T>,map:(record:ExternalRecord<T>)=>MappedRecord<unknown>,current:ReadonlyMap<string,SyncEntry>,policy:RetryPolicy,cursor?:string):Promise<ImportResult>{
 const page=await retryRead(()=>adapter.readPage(cursor),policy);
 if(page.nextCursor!==null&&page.nextCursor===cursor)throw new IntegrationError('invalid-record','Repeated pagination cursor');
 const valid:MappedRecord<unknown>[]=[];let invalidRecords=0;
 for(const raw of page.records){
  try{if(raw.source!==adapter.source)throw new IntegrationError('invalid-record','Unexpected adapter source');const mapped=map(raw);if(mapped.source!==adapter.source)throw new IntegrationError('invalid-record','Unexpected mapped source');valid.push(mapped);}
  catch(e){if(!(e instanceof IntegrationError)||e.code!=='invalid-record')throw e;invalidRecords++;}
 }
 return {...reconcile(valid,current),nextCursor:page.nextCursor,invalidRecords};
}
export interface SyncCheckpoint { source:ExternalSource; cursor:string|null; lastSuccessAt:string }
/** A backend must persist entries, conflicts and checkpoint atomically before continuing. */
