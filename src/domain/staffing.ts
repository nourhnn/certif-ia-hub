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

/**
 * Every trainer of the operational directory stays in the candidate list.
 * The standing explains why a proposal can or cannot be prepared now:
 * - ready: no known blocker;
 * - to-verify: a piece of information is unknown (availability), never treated as free or busy;
 * - proposed / assigned: the trainer already has an active proposal or assignment on this session;
 * - conflict: a real overlap was found in the known calendar;
 * - restricted: an internal business rule forbids staffing.
 */
export type CandidateStanding='ready'|'to-verify'|'proposed'|'assigned'|'conflict'|'restricted';
export interface CandidateFacts {
  assigned:boolean;
  activeProposal:boolean;
  /** Human-readable conflict, empty when none is known. */
  conflict:string;
  /** Human-readable restriction, empty when none applies. */
  restriction:string;
  /** True only when declared or synchronised availability covers the whole session. */
  availabilityCovered:boolean;
}
export interface CandidateAssessment {standing:CandidateStanding;label:string;detail:string;canPrepare:boolean}
export const candidateStandingOrder:readonly CandidateStanding[]=['ready','to-verify','proposed','assigned','conflict','restricted'];
const standingLabels:Record<CandidateStanding,string>={
  ready:'Prêt à proposer',
  'to-verify':'À vérifier',
  proposed:'Proposition en cours',
  assigned:'Déjà affecté',
  conflict:'Conflit d’agenda',
  restricted:'Restriction interne',
};
export function candidateStandingLabel(standing:CandidateStanding):string{return standingLabels[standing];}
export function assessCandidate(facts:CandidateFacts):CandidateAssessment{
  const result=(standing:CandidateStanding,detail:string):CandidateAssessment=>({standing,label:standingLabels[standing],detail,canPrepare:standing==='ready'});
  if(facts.restriction)return result('restricted',facts.restriction);
  if(facts.assigned)return result('assigned','Ce formateur est déjà affecté ou en cours de revalidation sur cette session.');
  if(facts.activeProposal)return result('proposed','Une proposition active existe déjà pour cette session.');
  if(facts.conflict)return result('conflict',facts.conflict);
  if(!facts.availabilityCovered)return result('to-verify','Disponibilité inconnue sur ce créneau : à confirmer avec le formateur ou dans son agenda.');
  return result('ready','Disponibilité couverte et aucun conflit connu.');
}

export interface CandidateProfileInput {
  skills:readonly unknown[];
  city?:unknown;
  rate?:unknown;
}
/** Profile fields that must be completed in the source of reference. Unknown history is not a data error. */
export function candidateDataGaps(input:CandidateProfileInput):string[]{
  const gaps:string[]=[];
  if(!input.skills.some(skill=>String(skill??'').trim()))gaps.push('Expertises');
  if(!String(input.city??'').trim())gaps.push('Ville');
  if(typeof input.rate!=='number'||!Number.isFinite(input.rate))gaps.push('TJM');
  return gaps;
}
export function compareCandidates<T extends {assessment:CandidateAssessment;score:{total:number|null}}>(left:T,right:T):number{
  return candidateStandingOrder.indexOf(left.assessment.standing)-candidateStandingOrder.indexOf(right.assessment.standing)
    ||(right.score.total??-1)-(left.score.total??-1);
}
export function standingCounts(list:readonly {assessment:CandidateAssessment}[]):Record<CandidateStanding,number>{
  const counts=Object.fromEntries(candidateStandingOrder.map(key=>[key,0])) as Record<CandidateStanding,number>;
  for(const item of list)counts[item.assessment.standing]+=1;
  return counts;
}
