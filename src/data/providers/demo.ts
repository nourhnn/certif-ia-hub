import type { BusinessSnapshot, Id } from '../../domain/types';
import type { DataProvider, ReadRepository } from '../repositories/contracts';
import { clone } from '../storage/local';
/** Read-only projection, detached from mutable classic-script state. */
export function createDemoProvider(read:()=>BusinessSnapshot): DataProvider {
 function repository<T extends {id:Id},I extends T['id']>(select:(s:BusinessSnapshot)=>readonly T[]):ReadRepository<T,I>{
  return {async list(){return clone(select(read()));},async get(id){const item=select(read()).find(row=>row.id===id);return item?clone(item):undefined;}};
 }
 return {kind:'demo',async snapshot(){return clone(read());},repositories:{
  clients:repository(s=>s.clients),trainers:repository(s=>s.trainers),formations:repository(s=>s.formations),sessions:repository(s=>s.sessions),
  proposals:repository(s=>s.proposals),assignments:repository(s=>s.assignments),deliverables:repository(s=>s.deliverables),availability:repository(s=>s.availability)
 }};
}
