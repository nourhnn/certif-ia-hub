import {describe,it,expect} from 'vitest';
import {missionRatingMetrics} from '../../src/domain/ratings';
describe('shared mission rating metrics',()=>{
 it('excludes missing, invalid and out-of-range values independently',()=>expect(missionRatingMetrics([{nps:9,formation5:4},{nps:11,formation5:5},{nps:0,formation5:6},null,{nps:'10'}])).toEqual({recommendation:{value:4.5,count:2},formation:{value:4.5,count:2}}));
 it('preserves public-only visibility and accepts zero',()=>expect(missionRatingMetrics([{nps:10,formation5:5,public:false},{nps:0,formation5:0,public:true},{nps:8}],true)).toEqual({recommendation:{value:0,count:1},formation:{value:0,count:1}}));
 it('preserves legacy fallback only when primary is nullish',()=>expect(missionRatingMetrics([{formation5:null,formationNote5:4},{formation5:0,formationNote5:5},{formation5:9,formationNote5:3}]).formation).toEqual({value:2,count:2}));
 it('distinguishes no measurement from zero',()=>expect(missionRatingMetrics([])).toEqual({recommendation:{value:null,count:0},formation:{value:null,count:0}}));
});
