import {describe,it,expect} from 'vitest';
import {mobileIcon} from '../../src/components/icons';
import {mobileIsDetail,mobileBackTarget,mobileTabItemsBase,mobileIsActiveBase} from '../../src/components/navigation';
describe('shared navigation components',()=>{
 it('preserves decorative icon dimensions and the effective close glyph',()=>{expect(mobileIcon('close',20)).toContain('width="20"');expect(mobileIcon('close')).toContain('M18 6 6 18M6 6l12 12');expect(mobileIcon('home')).toContain('aria-hidden="true"');});
 it('uses the default glyph for unknown and inherited keys',()=>{expect(mobileIcon('missing')).toBe(mobileIcon('more'));expect(mobileIcon('constructor')).toBe(mobileIcon('more'));});
 it('preserves detail back targets, including staffing context',()=>{expect(mobileIsDetail('trainer-detail')).toBe(true);expect(mobileIsDetail('home')).toBe(false);expect(mobileBackTarget('trainer-detail',true)).toBe('staffing');expect(mobileBackTarget('trainer-detail')).toBe('trainers');expect(mobileBackTarget('trainer-folder')).toBe('trainer-docs');});
 it('keeps five tabs in each base role',()=>{expect(mobileTabItemsBase(true).map(x=>x[0])).toEqual(['trainer-home','trainer-missions','trainer-calendar','trainer-scoping','more']);expect(mobileTabItemsBase(false).map(x=>x[0])).toEqual(['home','planning','staffing','scoping-calls','more']);});
 it('recognizes extra pages and open menus',()=>{expect(mobileIsActiveBase('more',false,{page:'formation-detail'})).toBe(true);expect(mobileIsActiveBase('more',true,{page:'trainer-docs'})).toBe(true);expect(mobileIsActiveBase('more',false,{page:'home',mobileMore:true})).toBe(true);expect(mobileIsActiveBase('more',false,{page:'home'})).toBe(false);});
});
