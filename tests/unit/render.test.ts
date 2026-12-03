import { describe,it,expect } from 'vitest';
import { createPipeline } from '../../src/core/render';
describe('render pipeline',()=>{
 it('runs the base without extensions',()=>expect(createPipeline<string>().run(()=> 'base')).toBe('base'));
 it('preserves wrapper registration order',()=>{const p=createPipeline<string>();p.register('first',next=>'first('+next()+')');p.register('second',next=>'second('+next()+')');expect(p.run(()=> 'base')).toBe('second(first(base))')});
 it('allows a page override without running base',()=>{const p=createPipeline<string>();p.register('mobile',()=> 'mobile');expect(p.run(()=>{throw Error('unexpected base')})).toBe('mobile')});
 it('rejects duplicate registrations',()=>{const p=createPipeline<void>();p.register('one',next=>next());expect(()=>p.register('one',next=>next())).toThrow('Duplicate extension')});
 it('keeps independent pipelines isolated',()=>{const a=createPipeline<string>(),b=createPipeline<string>();a.register('one',()=> 'a');expect(b.run(()=> 'b')).toBe('b');expect(a.names()).toEqual(['one'])});
});
