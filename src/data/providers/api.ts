import type { BusinessSnapshot, Id } from '../../domain/types';
import type { DataProvider, ReadRepository } from '../repositories/contracts';
import { IntegrationError } from '../integrations/contracts';

/** Future authenticated backend boundary. Not registered in the current demo. */
export interface SnapshotTransport { readSnapshot():Promise<BusinessSnapshot> }
export function createApiProvider(transport:SnapshotTransport):DataProvider {
 async function snapshot(){try{return structuredClone(await transport.readSnapshot());}catch(e){if(e instanceof IntegrationError)throw e;throw new IntegrationError('unavailable','Data service unavailable');}}
 function repository<T extends {id:Id},I extends T['id']>(select:(s:BusinessSnapshot)=>readonly T[]):ReadRepository<T,I>{
  return {async list(){return select(await snapshot());},async get(id){return select(await snapshot()).find(row=>row.id===id);}};
 }
 return {kind:'api',snapshot,repositories:{
  clients:repository(s=>s.clients),trainers:repository(s=>s.trainers),formations:repository(s=>s.formations),sessions:repository(s=>s.sessions),
  proposals:repository(s=>s.proposals),assignments:repository(s=>s.assignments),deliverables:repository(s=>s.deliverables),availability:repository(s=>s.availability)
 }};
}
