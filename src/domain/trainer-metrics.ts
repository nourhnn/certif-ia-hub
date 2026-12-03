import {applyBonus} from './kpi';
import {validRating} from './ratings';
type Part=[string,number|null,number];
export interface AvailabilityCheck {state?:string;dated?:boolean}
export function compatibility<T extends AvailabilityCheck|undefined>(input:{skills:readonly unknown[];topic:unknown;trainerCity?:string;sessionCity?:string;satisfaction5:number|null;check:T;eligible:boolean}){
 const normalize=(value:unknown)=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
 const topic=normalize(input.topic),expertise=input.skills.filter(Boolean).map(normalize).filter(Boolean);
 const matches=!topic||!expertise.length?null:expertise.includes(topic)?40:expertise.some(skill=>skill.includes(topic)||topic.includes(skill))?30:10;
 const availability=input.check?.state==='busy'?0:input.check?.state==='verified'||input.check?.dated?30:null;
 const location=input.trainerCity&&input.sessionCity?(input.trainerCity===input.sessionCity?15:6):null;
 const rating=validRating(input.satisfaction5,5);
 const satisfaction=rating===null?null:Math.round(rating*3);
 const parts:Part[]=[['Expertise et formation',matches,40],['Disponibilité connue',availability,30],['Zone géographique',location,15],['Satisfaction formation',satisfaction,15]];
 const total=parts.every(([,value])=>value!==null)?parts.reduce((sum,[,value])=>sum+(value??0),0):null;
 return {total,eligible:input.eligible,parts,check:input.check,reasons:[matches===40?'Compétence adaptée au sujet':matches===30?'Compétence apparentée':'Expertise à vérifier']};
}
export function reliability(input:{punctuality:number|null;nps:number|null;feedbackScores:readonly number[];incidentLevels:readonly (string|undefined)[];bonuses:number}){
 const satisfaction=input.nps==null?null:Math.min(100,Math.round(input.nps*10));
 const returns=input.feedbackScores.filter(Number.isFinite);
 const feedback=returns.length?Math.round(returns.reduce((n,f)=>n+f,0)/returns.length*10):null;
 const incidentQuality=input.incidentLevels.length?Math.max(0,100-input.incidentLevels.reduce((v,r)=>v+(r==='rouge'?45:15),0)):null;
 const parts:Part[]=[['Ponctualité documentaire',input.punctuality,30],['Satisfaction contextualisée',satisfaction,40],['Retours des missions',feedback,10],['Incidents vérifiés',incidentQuality,20]];
 const complete=parts.every(x=>x[1]!==null);
 const base=complete?Math.round(parts.reduce((n,x)=>n+(x[1]??0)*x[2],0)/100):null;
 return {...applyBonus(base,input.bonuses),parts,complete,base,bonuses:input.bonuses};
}
export function documentProgress(list:readonly {status?:string;versions?:readonly unknown[]}[],mode='submitted'):number{
 return list.length?Math.round(100*list.filter(d=>mode==='validated'?d.status==='Validé':(d.versions?.length??0)>0&&d.status!=='Refusé').length/list.length):0;
}
export function responseMetrics(proposals:readonly {sent?:boolean;status:string}[]){
 const sent=proposals.filter(x=>x.sent||['Envoyée','Acceptée','Refusée','Expirée'].includes(x.status));
 const answered=sent.filter(x=>['Acceptée','Refusée'].includes(x.status)).length;
 return {sent:sent.length,answered,percent:sent.length?Math.round(100*answered/sent.length):null};
}
