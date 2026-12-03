import type { BusinessSnapshot, Id } from './types';
export interface IntegrityIssue { code: 'duplicate' | 'missing-reference' | 'inconsistent-reference'; entity: string; id: Id; detail: string }
export function inspectIntegrity(data: BusinessSnapshot): IntegrityIssue[] {
 const issues: IntegrityIssue[] = [];
 function index(entity: string, rows: readonly {id: Id}[]) {
  const ids=new Set<Id>();
  for(const row of rows){if(ids.has(row.id))issues.push({code:'duplicate',entity,id:row.id,detail:'Duplicate ID'});ids.add(row.id);}
  return ids;
 }
 const clients=index('client',data.clients),trainers=index('trainer',data.trainers),formations=index('formation',data.formations),sessions=index('session',data.sessions),proposals=index('proposal',data.proposals),assignments=index('assignment',data.assignments);
 index('deliverable',data.deliverables);index('availability',data.availability);
 function ref(entity:string,id:Id,field:string,value:Id,ids:Set<Id>){if(!ids.has(value))issues.push({code:'missing-reference',entity,id,detail:field+': '+value});}
 for(const f of data.formations)ref('formation',f.id,'clientId',f.clientId,clients);
 for(const s of data.sessions)ref('session',s.id,'formationId',s.formationId,formations);
 for(const p of data.proposals){ref('proposal',p.id,'sessionId',p.sessionId,sessions);ref('proposal',p.id,'trainerId',p.trainerId,trainers);}
 for(const a of data.assignments){ref('assignment',a.id,'sessionId',a.sessionId,sessions);ref('assignment',a.id,'trainerId',a.trainerId,trainers);if(a.proposalId){ref('assignment',a.id,'proposalId',a.proposalId,proposals);const p=data.proposals.find(p=>p.id===a.proposalId);if(p&&(p.sessionId!==a.sessionId||p.trainerId!==a.trainerId))issues.push({code:'inconsistent-reference',entity:'assignment',id:a.id,detail:'proposal/session/trainer mismatch'});}}
 for(const d of data.deliverables){ref('deliverable',d.id,'formationId',d.formationId,formations);ref('deliverable',d.id,'sessionId',d.sessionId,sessions);if(d.trainerId!==undefined)ref('deliverable',d.id,'trainerId',d.trainerId,trainers);const s=data.sessions.find(s=>s.id===d.sessionId);if(s&&s.formationId!==d.formationId)issues.push({code:'inconsistent-reference',entity:'deliverable',id:d.id,detail:'formation/session mismatch'});}
 for(const a of data.availability)ref('availability',a.id,'trainerId',a.trainerId,trainers);
 for(const id of Object.keys(data.ratings))ref('rating',id,'assignmentId',id,assignments);
 for(const f of data.trainerFeedback){const id=f.sessionId+':'+f.trainerId+':'+f.day;ref('feedback',id,'sessionId',f.sessionId,sessions);ref('feedback',id,'trainerId',f.trainerId,trainers);}
 return issues;
}
