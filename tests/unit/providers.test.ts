import { describe,it,expect } from 'vitest';
import type { BusinessSnapshot } from '../../src/domain/types';
import { createDemoProvider } from '../../src/data/providers/demo';
import { inspectIntegrity } from '../../src/domain/integrity';
const fixture=():BusinessSnapshot=>({clients:[{id:'C1',name:'Demo'}],trainers:[{id:1,name:'Demo',rate:500,city:'Paris',skills:[]}],formations:[{id:'F1',clientId:'C1',title:'Demo',sessionIds:[1],status:'Planifiée'}],sessions:[{id:1,formationId:'F1',date:'2026-12-10',start:'09:00',end:'17:00',people:8,required:1,status:'Planifiée'}],proposals:[],assignments:[],deliverables:[],availability:[],ratings:{},trainerFeedback:[]});
describe('data ready contracts',()=>{
 it('exposes typed repositories and snapshots',async()=>{const p=createDemoProvider(fixture);expect(await p.repositories.sessions.get(1)).toMatchObject({formationId:'F1'});expect(await p.repositories.sessions.get(99)).toBeUndefined();expect(await p.repositories.clients.list()).toHaveLength(1);expect(await p.snapshot()).toEqual(fixture());});
 it('isolates returned entities from mutable state',async()=>{const f=fixture(),p=createDemoProvider(()=>f);const client=await p.repositories.clients.get('C1');if(!client)throw Error('missing client');client.name='changed';expect(f.clients[0].name).toBe('Demo');});
 it('reads the latest snapshot rather than a stale copy',async()=>{let f=fixture();const p=createDemoProvider(()=>f);f={...f,clients:[{id:'C2',name:'New'}]};expect(await p.repositories.clients.get('C1')).toBeUndefined();expect(await p.repositories.clients.get('C2')).toBeDefined();});
 it('accepts a coherent model',()=>expect(inspectIntegrity(fixture())).toEqual([]));
 it('detects orphan relationships and duplicate IDs',()=>{const f=fixture();const issues=inspectIntegrity({...f,clients:[],sessions:[...f.sessions,...f.sessions]});expect(issues.map(i=>i.code)).toContain('duplicate');expect(issues.map(i=>i.code)).toContain('missing-reference');});
 it('detects mismatched document formation',()=>{const f=fixture();expect(inspectIntegrity({...f,deliverables:[{id:'D1',formationId:'F2',sessionId:1,type:'AUDIT',owner:'interne',status:'Validé',versions:[]}]}).some(i=>i.code==='inconsistent-reference')).toBe(true);});
});
