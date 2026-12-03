export function validRating(value: unknown, max: number): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= max ? value : null;
}
export function ratingAverage(values: readonly unknown[]): number | null {
  const valid = values.filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
  return valid.length ? valid.reduce((a,b)=>a+b,0)/valid.length : null;
}

/** Distinct from the historical UI label NPS /10. Only valid values are included. */
export function recommendationAverage(values:readonly unknown[]):number|null {
 return ratingAverage(values.map(v=>validRating(v,10)));
}
export function satisfactionAverage(values:readonly unknown[]):number|null {
 return ratingAverage(values.map(v=>validRating(v,5)));
}
/** Standard NPS: percentage of promoters minus detractors, on the -100..100 scale. */
export function netPromoterScore(values:readonly unknown[]):number|null {
 const valid=values.map(v=>validRating(v,10)).filter((v):v is number=>v!==null&&Number.isInteger(v));
 if(!valid.length)return null;
 return 100*(valid.filter(v=>v>=9).length-valid.filter(v=>v<=6).length)/valid.length;
}

export interface RatingMetric { value:number|null; count:number }
export interface RatingInput { nps?:unknown; formation5?:unknown; formationNote5?:unknown; public?:boolean }
/** Caller supplies completed assignments only; preserve legacy fallback and visibility. */
export function missionRatingMetrics(ratings:readonly (RatingInput|null|undefined)[], publicOnly=false):{recommendation:RatingMetric;formation:RatingMetric}{
 const selected=ratings.filter(r=>r&&(!publicOnly||r.public===true));
 const recommendation=selected.map(r=>validRating(r?.nps,10)).filter((v):v is number=>v!==null);
 const formation=selected.map(r=>validRating(r?.formation5??r?.formationNote5,5)).filter((v):v is number=>v!==null);
 return {recommendation:{value:ratingAverage(recommendation),count:recommendation.length},formation:{value:ratingAverage(formation),count:formation.length}};
}
