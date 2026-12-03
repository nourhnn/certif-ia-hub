import { docCategory } from './documents';
import { parisToday } from './dates';

export const trainerBonusValue=5;
export function bonusPoints(count:number):number{return count*trainerBonusValue;}
export function applyBonus(base:number|null,count:number):{total:number|null;bonusPoints:number}{
 const total=base===null?null:Math.min(100,base+bonusPoints(count));
 return {total,bonusPoints:total===null||base===null?0:total-base};
}
export function estimatedGains(missions:readonly {rate:unknown;days:unknown}[]):number|null{
 let total=0;
 for(const {rate,days} of missions){
  if(typeof rate!=='number'||!Number.isFinite(rate)||rate<0||typeof days!=='number'||!Number.isFinite(days)||days<=0)return null;
  total+=rate*days;
 }
 return total;
}
type DocumentTiming={type?:string;title?:string;status?:string;dueDate?:string|null;versions?:readonly {at?:string|null}[]};
type TimingCounts={onTime:number;late:number;overdue:number;pending:number;unknown:number};
const emptyCounts=():TimingCounts=>({onTime:0,late:0,overdue:0,pending:0,unknown:0});
/** Preparation counts use the first deposit in Paris time; preserve the historical denominator. */
export function preparationTiming(docs:readonly DocumentTiming[],today:string,columns:readonly (readonly [string,string])[]){
 const totals=emptyCounts(),categories=new Map<string,TimingCounts>();
 for(const doc of docs){
  const category=docCategory(doc),label=columns.find(([key])=>key===category)?.[1];
  if(!label||category==='BILANS'||doc.status==='Non applicable')continue;
  const bucket=categories.get(label)??emptyCounts(),first=doc.versions?.[0]?.at;
  let status:keyof TimingCounts;
  if(!doc.dueDate||!/^\d{4}-\d{2}-\d{2}$/.test(doc.dueDate))status='unknown';
  else if(!doc.versions?.length)status=doc.dueDate<today?'overdue':'pending';
  else if(!first||!Number.isFinite(Date.parse(first)))status='unknown';
  else status=parisToday(new Date(first))<=doc.dueDate?'onTime':'late';
  bucket[status]++;totals[status]++;categories.set(label,bucket);
 }
 return {...totals,categories,measurable:totals.onTime+totals.late+totals.overdue};
}
/** Historical report uses UTC date prefix, not preparation's Paris date. */
export function firstDepositPunctuality<T extends DocumentTiming>(docs:readonly T[]){
 const punctual:T[]=[];
 let onTime=0;
 for(const doc of docs){
  const at=doc.versions?.[0]?.at;
  if(!doc.dueDate||!at)continue;
  punctual.push(doc);
  if(at.slice(0,10)<=doc.dueDate)onTime++;
 }
 return {punctual,onTime};
}
export function anyDepositPunctuality(docs:readonly DocumentTiming[]):number|null{
 return docs.length?Math.round(100*docs.filter(d=>d.versions?.some(v=>v.at&&d.dueDate&&v.at.slice(0,10)<=d.dueDate)).length/docs.length):null;
}
export function lastDepositPunctuality(docs:readonly DocumentTiming[]):number{
 return docs.filter(d=>{const at=d.versions?.at(-1)?.at;return at&&d.dueDate&&at.slice(0,10)<=d.dueDate;}).length;
}
