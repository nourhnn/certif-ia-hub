import { describe,it,expect,vi } from 'vitest';
import { reconcile,retryRead,importPage } from '../../src/data/integrations/sync';
import { IntegrationError } from '../../src/data/integrations/contracts';
import { mapHubSpot } from '../../src/data/integrations/mappers';
import type { HubSpotInput } from '../../src/data/integrations/mappers';
import type { SourceAdapter } from '../../src/data/integrations/contracts';
import { recommendationAverage,satisfactionAverage,netPromoterScore } from '../../src/domain/ratings';
const raw=(name='Demo',updatedAt='2026-12-03T08:00:00Z')=>({source:'hubspot' as const,externalId:'1',updatedAt,payload:{kind:'client' as const,name}});
const record=(name?:string,at?:string)=>mapHubSpot(raw(name,at));
const policy=()=>({maxAttempts:3,baseDelayMs:100,maxDelayMs:5000,sleep:vi.fn(async(_ms:number)=>{})});
describe('sync planning',()=>{
 it('inserts once and ignores replay',()=>{const r=record();const first=reconcile([r,r],new Map());expect(first.entries.size).toBe(1);expect(first.outcomes.map(x=>x.decision)).toEqual(['insert','unchanged']);});
 it('updates newer records and rejects stale versions',()=>{const old=record(),fresh=record('Updated','2026-12-03T09:00:00Z');expect(reconcile([old,fresh,old],new Map()).outcomes.map(x=>x.decision)).toEqual(['insert','update','stale']);});
 it('retains local edits on conflict',()=>{const r=record();const current=new Map([[r.key,{record:r,locallyModified:true}]]);const result=reconcile([record('Changed','2026-12-03T09:00:00Z')],current);expect(result.outcomes[0].decision).toBe('conflict');expect(result.entries.get(r.key)?.record.data).toEqual(r.data);});
 it('detects equal timestamps with different payloads',()=>expect(reconcile([record(),record('Changed')],new Map()).outcomes[1].decision).toBe('conflict'));
 it('rejects unauthorized sources',()=>{const r=record();expect(reconcile([{...r,source:'notion'}],new Map()).outcomes[0].decision).toBe('rejected');});
 it('retries temporary failure with Retry-After',async()=>{const p=policy();const read=vi.fn().mockRejectedValueOnce(new IntegrationError('rate-limited','Limit',2)).mockResolvedValue('ok');expect(await retryRead(read,p)).toBe('ok');expect(p.sleep).toHaveBeenCalledWith(2000);});
 it('does not retry forbidden requests',async()=>{const read=vi.fn().mockRejectedValue(new IntegrationError('forbidden','Denied'));await expect(retryRead(read,policy())).rejects.toMatchObject({code:'forbidden'});expect(read).toHaveBeenCalledTimes(1);});
 it('stops after the retry budget',async()=>{const read=vi.fn().mockRejectedValue(new IntegrationError('unavailable','Offline'));await expect(retryRead(read,policy())).rejects.toMatchObject({code:'unavailable'});expect(read).toHaveBeenCalledTimes(3);});
 it('imports valid records and counts invalid records without advancing state on fetch failure',async()=>{const adapter:SourceAdapter<HubSpotInput>={source:'hubspot',async readPage(){return {records:[raw(),raw('')],nextCursor:'page2'};}};const current=new Map();const result=await importPage(adapter,mapHubSpot,current,policy());expect(result.invalidRecords).toBe(1);expect(result.nextCursor).toBe('page2');expect(result.entries.size).toBe(1);expect(current.size).toBe(0);});
 it('rejects a repeated cursor',async()=>{const adapter:SourceAdapter<HubSpotInput>={source:'hubspot',async readPage(){return {records:[],nextCursor:'same'};}};await expect(importPage(adapter,mapHubSpot,new Map(),policy(),'same')).rejects.toMatchObject({code:'invalid-record'});});
});
describe('KPI definitions',()=>{
 it('validates each independent scale',()=>{expect(recommendationAverage([8,10,11,null])).toBe(9);expect(satisfactionAverage([4,5,6,null])).toBe(4.5);});
 it('calculates true NPS separately from the /10 average',()=>{expect(netPromoterScore([10,9,8,6])).toBe(25);expect(netPromoterScore([null,11,8.5])).toBeNull();});
});
