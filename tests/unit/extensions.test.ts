import { describe,it,expect } from 'vitest';
import { createExtension } from '../../src/core/extensions';
describe('typed extension boundary',()=>{
 it('runs fallback with arguments before registration',()=>{const e=createExtension<[number,number],number>();expect(e.run((a,b)=>a+b,2,3)).toBe(5)});
 it('wraps fallback while preserving arguments',()=>{const e=createExtension<[number],number>();e.register((base,a)=>base(a)*2);expect(e.run(a=>a+1,3)).toBe(8)});
 it('can replace fallback',()=>{const e=createExtension<[],string>();e.register(()=> 'override');expect(e.run(()=>{throw Error('fallback')})).toBe('override')});
 it('prevents accidental duplicate registration',()=>{const e=createExtension<[],boolean>();e.register(()=>true);expect(()=>e.register(()=>false)).toThrow('Extension already registered')});
});
