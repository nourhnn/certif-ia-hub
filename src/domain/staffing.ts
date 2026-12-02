import { activeAssignments } from '../data/repositories/queries';
type AssignmentLike = {id:string;sessionId:number;trainerId:number;status:string};
type StaffingSession = {id:number;required:number;status:string};
type ProposalLike = {sessionId:number;status:string};
export function openCount(s:StaffingSession,assignments:readonly AssignmentLike[]):number {
  return Math.max(0,s.required-activeAssignments(assignments,s.id).length);
}
export function staffingLabel(s:StaffingSession,assignments:readonly AssignmentLike[],proposals:readonly ProposalLike[]):string {
  const done=activeAssignments(assignments,s.id).length;
  if(s.status==='Réalisée')return 'Réalisée';
  if(done>=s.required)return 'Staffing complet';
  if(done>0)return 'Staffing partiel';
  if(proposals.some(p=>p.sessionId===s.id&&['Prête','Autorisée à l’envoi','Envoyée','Acceptée'].includes(p.status)))return 'Propositions en cours';
  return 'À staffer';
}
