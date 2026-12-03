import { describe,it,expect } from 'vitest';
import { shiftDate,parisToday } from '../../src/domain/dates';
import { validRating,ratingAverage } from '../../src/domain/ratings';
import { sessionDayCount,isCompletedAssignment } from '../../src/domain/sessions';
import { documentDeadline,docCategory } from '../../src/domain/documents';
import { openCount,staffingLabel } from '../../src/domain/staffing';
import { clone,loadData,saveData } from '../../src/data/storage/local';
import { completedAssignments } from '../../src/data/repositories/queries';

const session={id:101,date:'2026-12-03',feedbackDays:2,formationId:'F1',required:2,status:'Planifiée'};
const confirmed={id:'A1',sessionId:101,trainerId:1,status:'Confirmée'};
describe('domain contracts',()=>{
 it('calendar offset crosses month',()=>expect(shiftDate('2026-12-03',-28)).toBe('2026-11-05'));
 it('Paris calendar date',()=>expect(parisToday(new Date('2026-12-02T23:30:00Z'))).toBe('2026-12-03'));
 it('zero rating remains valid',()=>expect(validRating(0,5)).toBe(0));
 it('invalid ratings are excluded',()=>expect([validRating(null,5),validRating(6,5),validRating(-1,5)]).toEqual([null,null,null]));
 it('average excludes missing values',()=>expect(ratingAverage([null,0,10])).toBe(5));
 it('duration fallback',()=>expect(sessionDayCount({id:101},[session])).toBe(2));
 it('report deadline anchors last day',()=>expect(documentDeadline(session,'BILANS')).toBe('2026-12-11'));
 it('document category normalized',()=>expect(docCategory({type:'BILAN'})).toBe('BILANS'));
 it('requires both completed statuses',()=>expect(isCompletedAssignment({...confirmed,status:'Réalisée'},session)).toBe(false));
 it('only completed missions counted',()=>expect(completedAssignments([{...confirmed,status:'Réalisée'}],[{...session,status:'Réalisée'}],1)).toHaveLength(1));
 it('partial staffing',()=>{expect(openCount(session,[confirmed])).toBe(1);expect(staffingLabel(session,[confirmed],[])).toBe('Staffing partiel')});
 it('draft not counted as sent proposal',()=>expect(staffingLabel(session,[],[{sessionId:101,status:'Brouillon'}])).toBe('À staffer'));
});
describe('local storage contract',()=>{
 it('preserves V1 envelope and saved data',()=>{const map=new Map<string,string>();const storage={getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>{map.set(k,v)}};const data={sessions:[session]};saveData(storage,'demo',data);expect(JSON.parse(map.get('demo') ?? 'null')).toEqual({version:1,data});expect(loadData(storage,'demo',{sessions:[]})).toEqual(data)});
 it('fallback is a separate copy',()=>{const data={sessions:[session]};const storage={getItem:()=>'{invalid',setItem:()=>{}};expect(loadData(storage,'demo',data)).not.toBe(data);expect(clone(data).sessions).not.toBe(data.sessions)});
});
