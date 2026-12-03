import { describe,it,expect } from 'vitest';
import { parseHash,formatHash,validPages } from '../../src/core/router';
import { changePage,changeRole,restoreRoute } from '../../src/core/navigation';
import { createUiState } from '../../src/core/state';
const state=()=>({...createUiState([1,2]),role:'amo' as 'amo'|'formateur',selectedDocGroup:null as string|null});
describe('router',()=>{
 it('AMO deep link',()=>expect(parseHash('#/interne/session-detail/101')).toEqual({role:'amo',page:'session-detail',detail:'101'}));
 it('trainer deep link',()=>expect(parseHash('#/formateur/trainer-folder/F1')).toEqual({role:'formateur',page:'trainer-folder',detail:'F1'}));
 it('rejects invalid hashes',()=>expect(parseHash('#/unknown/home')).toBeNull());
 it('cross-role route falls back to role home',()=>expect(parseHash('#/formateur/staffing')).toEqual({role:'formateur',page:'trainer-home'}));
 it('scoping and mobile routes are centrally registered',()=>{expect(validPages('amo')).toContain('scoping-calls');expect(validPages('amo')).toContain('mobile-tasks');expect(validPages('formateur')).toContain('trainer-scoping');expect(validPages('formateur')).toContain('trainer-tasks')});
 it('formats selected entity',()=>expect(formatHash({...state(),page:'formation-detail',selectedFormation:'F1'})).toBe('#/interne/formation-detail/F1'));
 it('formats trainer home',()=>expect(formatHash({...state(),role:'formateur',page:'trainer-home'})).toBe('#/formateur/trainer-home'));
 it('page change resets search and selects document filter',()=>{const s=state();s.search='abc';changePage(s,'documents');expect([s.page,s.search,s.filter]).toEqual(['documents','','open'])});
 it('role change selects trainer',()=>{const s=state();changeRole(s,'trainer-2');expect([s.role,s.page,s.trainerId]).toEqual(['formateur','trainer-home',2])});
 it('restore existing session',()=>{const s=state();restoreRoute(s,'#/interne/session-detail/101',{session:id=>id==='101',trainer:()=>false});expect(s.selectedSession).toBe(101)});
 it('missing session does not overwrite selection',()=>{const s=state();restoreRoute(s,'#/interne/session-detail/999',{session:()=>false,trainer:()=>false});expect(s.selectedSession).toBe(102)});
});
