import { isCompletedAssignment } from '../../domain/sessions';

type EntityId = string | number;
type Entity = {id: EntityId};
type AssignmentLike = {id:string;sessionId:number;trainerId:number;status:string};
type SessionLike = {id:number;formationId:string;status:string};

export function byId<T extends Entity>(items: readonly T[], id: EntityId): T | undefined {
  return items.find(item=>item.id===id);
}
export function sessionById<T extends SessionLike>(sessions: readonly T[], id: EntityId): T | undefined {
  return byId(sessions,Number(id));
}
export function activeAssignments<T extends AssignmentLike>(assignments: readonly T[], id: EntityId): T[] {
  return assignments.filter(a=>a.sessionId===Number(id)&&['Confirmée','Réalisée'].includes(a.status));
}
export function completedAssignments<T extends AssignmentLike>(assignments: readonly T[], sessions: readonly SessionLike[], id: EntityId): T[] {
  return assignments.filter(a=>a.trainerId===Number(id)&&isCompletedAssignment(a,sessionById(sessions,a.sessionId)));
}
export function trainerIdsForClient(sessions: readonly SessionLike[], formations: readonly {id:string;clientId:string}[], assignments: readonly AssignmentLike[], id: string): number[] {
  const ids = new Set(sessions.filter(s=>byId(formations,s.formationId)?.clientId===id).map(s=>s.id));
  return [...new Set(assignments.filter(a=>ids.has(a.sessionId)&&['Confirmée','Réalisée'].includes(a.status)).map(a=>a.trainerId))];
}
export function feedbackRecord<T extends {sessionId:number;day:number;trainerId:number}>(feedback: readonly T[] | undefined, sessionId:number, day:number, trainerId:number): T | undefined {
  return (feedback||[]).find(item=>item.sessionId===sessionId&&item.day===day&&item.trainerId===trainerId);
}
