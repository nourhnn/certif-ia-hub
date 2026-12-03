import type { Session, DocumentVersion } from '../../domain/types';
import type { historyScenarios, seedSessions, initialData, feedbackDemoSources } from './fixtures';

type DemoSession = Session & {city?: string;topic?: string;modality?: string};
type DemoAssignment = {id:string;sessionId:number;trainerId:number;status:string;dailyRate?:number};
type DemoDocument = {id:string;formationId:string;sessionId:number;title:string;type:string;owner:string;trainerId?:number;status:string;dueDate?:string|null;versions: Array<DocumentVersion & {uploader?:string}>};
type DemoFeedback = {sessionId:number;day:number;trainerId:number;source:string;summary:string;sentAt:string|null};
type DemoDb = {
  sessions:DemoSession[]; assignments:DemoAssignment[]; deliverables:DemoDocument[];
  proposals:Array<{id:string;sessionId:number;status:string;expires?:string;created?:string}>;
  availability:Array<{id:string;trainerId:number;date:string;start?:string;end?:string;status:string;source:string}>;
  trainerFeedback?:DemoFeedback[]; coherentHistoryV1?:boolean; documentCoherenceV1?:boolean;
  coherenceV1?:boolean; staffingDemoSlots?:boolean; demoTestVersion?:number;
  reminders?:unknown[]; feedback?:unknown[]; notifLog?:unknown[]; internalReviews?:unknown[];
  [key:string]:unknown;
};
export interface DemoMigrationContext {
  db:DemoDb; historyScenarios:typeof historyScenarios; seedSessions:typeof seedSessions; initialData:typeof initialData; feedbackDemoSources:typeof feedbackDemoSources;
  parisToday:()=>string; shiftDate:(date:string,days:number)=>string; clone:<T>(value:T)=>T; save:()=>void;
  sessionById:(id:number)=>DemoSession|undefined; docCategory:(d:DemoDocument)=>string;
  documentDeadline:(s:DemoSession|undefined,type:string)=>string|null;
  feedbackRecord:(sessionId:number,day:number,trainerId:number)=>unknown;
  syncDocumentDeadlines:(s:DemoSession,force:boolean)=>void;
}

// Transitional migration adapter; intentionally preserves existing local V1 schema.
export function initializeDemo(context: DemoMigrationContext): void{
const {db,historyScenarios,seedSessions,initialData,feedbackDemoSources,parisToday,shiftDate,clone,save,sessionById,docCategory,documentDeadline,feedbackRecord,syncDocumentDeadlines}=context;
function installCoherentHistory(){
  if(db.coherentHistoryV1)return;
  const today=parisToday();
  for(const h of historyScenarios){
    if(sessionById(h.id)||db.assignments.some(a=>a.id==='AH'+h.id))continue;
    const date=shiftDate(today,h.offset);
    db.sessions.push({id:h.id,formationId:h.formationId,date,start:'09:00',end:'17:00',city:h.city,people:h.people,required:1,status:'Réalisée',topic:h.topic,modality:'Présentiel',feedbackDays:1});
    db.assignments.push({id:'AH'+h.id,sessionId:h.id,trainerId:h.trainerId,status:'Réalisée',dailyRate:h.rate});
    for(const [type,title,owner,offset] of [['AUDIT','Audit client','interne',-28],['PROGRAMME','Programme de formation','formateur',-7],['SUPPORT','Support pédagogique','formateur',-3],['BILANS','Bilan de formation','interne',7]] as const){
      const dueDate=shiftDate(date,offset);
      db.deliverables.push({id:'DH'+h.id+'-'+type,formationId:h.formationId,sessionId:h.id,title,type,owner,...(owner==='formateur'?{trainerId:h.trainerId}:{}),status:'Validé',dueDate,versions:[{number:1,filename:type+'-demo-'+h.id+'.pdf',status:'Validé',at:shiftDate(dueDate,-1)+'T10:00:00.000Z',uploader:owner==='formateur'?'formateur':'amo'}]});
    }
  }
  db.coherentHistoryV1=true;
  save();
}
function installDocumentCoherence(){
 if(db.documentCoherenceV1)return;
 for(const h of historyScenarios){
   const s=sessionById(h.id);if(!s||s.status!=='Réalisée')continue;
   if(!db.deliverables.some(d=>d.sessionId===h.id&&docCategory(d)==='CADRAGE')){
     const dueDate=documentDeadline(s,'CADRAGE');
     db.deliverables.push({id:'DH'+h.id+'-CADRAGE',formationId:s.formationId,sessionId:s.id,title:'Cadrage (Audit)',type:'CADRAGE',owner:'interne',status:'Validé',dueDate,versions:[{number:1,filename:'CADRAGE-demo-'+h.id+'.pdf',status:'Validé',at:shiftDate(dueDate??s.date,-1)+'T10:00:00.000Z',uploader:'amo'}]});
   }
   db.trainerFeedback??=[];
   if(!feedbackRecord(s.id,1,h.trainerId))db.trainerFeedback.push({sessionId:s.id,day:1,trainerId:h.trainerId,source:'Retour fictif de démonstration.',summary:'Atelier réalisé ; exemple de retour simulé.',sentAt:s.date+'T17:00:00.000Z'});
 }
 for(const s of db.sessions)syncDocumentDeadlines(s,true);
 db.documentCoherenceV1=true;save();
}
function initV17(){installDemoTestData();installCoherentHistory();installDocumentCoherence();if(!db.coherenceV1){const p=db.proposals.find(p=>p.id==='P1'&&p.status==='Envoyée'&&p.expires==='2026-11-15');const s=p&&sessionById(p.sessionId);if(s){p.expires=shiftDate(s.date,-1);p.created=shiftDate(s.date,-3);}db.coherenceV1=true;save();}if(!db.staffingDemoSlots){db.staffingDemoSlots=true;const sample=[[1,102],[6,102],[4,104]];for(const [trainerId,sessionId] of sample){const session=sessionById(sessionId);if(session&&!db.availability.some(a=>a.trainerId===trainerId&&a.date===session.date))db.availability.push({id:'AV-demo-'+trainerId+'-'+sessionId,trainerId,date:session.date,start:session.start,end:session.end,status:'Disponible',source:'déclaration démo'})}}if(!db.reminders)db.reminders=[];if(!db.feedback)db.feedback=[];if(!db.notifLog)db.notifLog=[];if(!db.internalReviews)db.internalReviews=[];for(const d of db.deliverables){if(d.status==='Correction demandée')d.status='Refusé';for(const v of d.versions||[])if(v.status==='Correction demandée')v.status='Refusé';if(!d.dueDate){const se=sessionById(d.sessionId);d.dueDate=documentDeadline(se,docCategory(d));}}}

function installDemoTestData(){
  if(db.demoTestVersion===1)return;
  const today=parisToday();
  for(const [key,value] of Object.entries(initialData))if(Array.isArray(value)&&!Array.isArray(db[key]))db[key]=clone(value);
  for(const session of seedSessions)if(!sessionById(session.id))db.sessions.push(clone(session));
  const atlas=sessionById(101);
  if(atlas){
    atlas.feedbackDays=2;
    atlas.date=today;
    atlas.status='Planifiée';
  }
  const completed=sessionById(105);
  if(completed){
    completed.date=shiftDate(today,-7);
    completed.status='Réalisée';
  }
  for(const [id,offset] of [[103,3],[104,7],[102,2]]){
    const session=sessionById(id);
    if(session)session.date=shiftDate(today,offset);
  }
  for(const assignment of initialData.assignments){
    if(!db.assignments.some(item=>item.sessionId===assignment.sessionId&&item.trainerId===assignment.trainerId)){
      db.assignments.push(clone(assignment));
    }
  }
  const assigned=db.assignments.find(item=>item.sessionId===101&&item.trainerId===1);
  if(assigned)assigned.status='Confirmée';
  db.trainerFeedback??=[];
  if(!feedbackRecord(103,1,2))db.trainerFeedback.push({sessionId:103,day:1,trainerId:2,source:feedbackDemoSources[1],summary:'',sentAt:null});
  if(!feedbackRecord(105,1,1))db.trainerFeedback.push({
    sessionId:105,day:1,trainerId:1,source:feedbackDemoSources[1],
    summary:'### Déroulé et participation\n• 10 participants sur 12 inscrits.\n\n### Ce qui a bien fonctionné\n• Les binômes ont amélioré leurs réponses grâce aux exemples métier.\n\n### Difficultés et points de vigilance\n• Un accès reste à vérifier.\n\n### Ajustements proposés pour J2\n• Exemple guidé proposé. Exercice sur les comptes rendus à confirmer.',
    sentAt:shiftDate(today,-7)+'T17:00:00.000Z'
  });
  for(const doc of db.deliverables){
    const session=sessionById(doc.sessionId);
    if(session)doc.dueDate=documentDeadline(session,docCategory(doc));
  }
  db.demoTestVersion=1;
  save();
}


initV17();
}
