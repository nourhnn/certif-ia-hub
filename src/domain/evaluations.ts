import { netPromoterScore, recommendationAverage, satisfactionAverage } from './ratings';

/** One participant answer, already attached to a session. Missing answers are absent, never zero. */
export interface ParticipantEvaluation { recommendationScore?: number; satisfaction5?: number }

export interface EvaluationPublicationPolicy {
  /** Minimum number of valid answers before a result can be shown outside the AMO. */
  minimumAnswers: number;
}
/** Placeholder pending Nour's decision; AMO review stays mandatory whatever the count. */
export const defaultPublicationPolicy: EvaluationPublicationPolicy = { minimumAnswers: 1 };

export interface SessionEvaluationSummary {
  responses: number;
  /** Average 0–10 recommendation score, the value shown today as « NPS /10 ». */
  recommendation: { value: number | null; count: number };
  /** Statistical NPS on −100..100, kept separate from the /10 average. */
  netPromoter: { value: number | null; count: number };
  /** Average training rating /5. */
  satisfaction: { value: number | null; count: number };
}

export function summarizeSessionEvaluations(answers: readonly ParticipantEvaluation[]): SessionEvaluationSummary {
  const recommendations = answers.map(answer => answer.recommendationScore).filter((value): value is number => value !== undefined);
  const satisfactions = answers.map(answer => answer.satisfaction5).filter((value): value is number => value !== undefined);
  const recommendation = recommendationAverage(recommendations);
  const netPromoter = netPromoterScore(recommendations);
  const satisfaction = satisfactionAverage(satisfactions);
  const validRecommendations = recommendations.filter(value => Number.isFinite(value) && value >= 0 && value <= 10);
  return {
    responses: answers.length,
    recommendation: { value: recommendation, count: validRecommendations.length },
    netPromoter: { value: netPromoter, count: validRecommendations.filter(Number.isInteger).length },
    satisfaction: { value: satisfaction, count: satisfactions.filter(value => Number.isFinite(value) && value >= 0 && value <= 5).length },
  };
}

export type EvaluationVisibility = 'pending-source' | 'awaiting-answers' | 'awaiting-review' | 'published';
/**
 * Real evaluation results reach the trainer only when the source import was verified,
 * enough answers exist and an AMO approved publication.
 */
export function evaluationVisibility(input: {
  sourceVerified: boolean;
  summary: SessionEvaluationSummary;
  approvedByAmo: boolean;
  policy?: EvaluationPublicationPolicy;
}): EvaluationVisibility {
  if (!input.sourceVerified) return 'pending-source';
  const policy = input.policy ?? defaultPublicationPolicy;
  const measurable = Math.max(input.summary.recommendation.count, input.summary.satisfaction.count);
  if (measurable < policy.minimumAnswers) return 'awaiting-answers';
  return input.approvedByAmo ? 'published' : 'awaiting-review';
}
