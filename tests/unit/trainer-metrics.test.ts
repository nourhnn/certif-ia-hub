import {describe,it,expect} from 'vitest';
import {compatibility,reliability,documentProgress,responseMetrics} from '../../src/domain/trainer-metrics';
describe('trainer metrics',()=>{
 const input={skills:['Intelligence artificielle','Écriture'],topic:'ecriture',trainerCity:'Paris',sessionCity:'Paris',satisfaction5:5,check:{state:'verified'},eligible:true};
 it('preserves normalized expertise and matching weights',()=>expect(compatibility(input).total).toBe(100));
 it('does not score unknown availability and keeps eligibility separate',()=>{expect(compatibility({...input,check:undefined}).total).toBeNull();expect(compatibility({...input,check:{state:'busy'},eligible:false})).toMatchObject({total:70,eligible:false});});
 it('scores satisfaction out of 15 and leaves missing data unscored',()=>{
   expect(compatibility({...input,satisfaction5:4}).total).toBe(97);
   expect(compatibility({...input,satisfaction5:null}).total).toBeNull();
 });
 it('requires all four reliability measures and caps bonuses',()=>{const r={punctuality:100,nps:10,feedbackScores:[10],incidentLevels:['jaune'],bonuses:1};expect(reliability(r)).toMatchObject({base:97,total:100,bonusPoints:3});expect(reliability({...r,incidentLevels:[]})).toMatchObject({total:null,complete:false});});
 it('distinguishes submitted from validated documents',()=>{const docs=[{status:'Validé',versions:[{}]},{status:'Refusé',versions:[{}]},{status:'En attente',versions:[{}]}];expect(documentProgress(docs)).toBe(67);expect(documentProgress(docs,'validated')).toBe(33);expect(documentProgress([])).toBe(0);});
 it('counts sent and answered proposals with the historical statuses',()=>expect(responseMetrics([{status:'Brouillon'},{status:'Envoyée'},{status:'Acceptée'},{status:'Refusée'},{status:'Expirée'}])).toEqual({sent:4,answered:2,percent:50}));
});
