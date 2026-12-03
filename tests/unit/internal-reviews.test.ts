import { describe, expect, it } from 'vitest';
import { prepareInternalReview } from '../../src/domain/internal-reviews';

const audit = { id: 'IR2', createdAt: '2026-12-03T10:00:00Z' };
const yellow = { id: 'IR1', trainerId: 1, kind: 'carton', level: 'jaune' } as const;
const input = { trainerId: 1, kind: 'carton', level: 'jaune', reason: 'Justificatif interne' };

describe('internal review rules', () => {
  it('links a second active yellow card to a private, unverified red card', () => {
    const result = prepareInternalReview([yellow], input, audit);
    expect(result.record).toMatchObject({ level: 'rouge', escalatedFrom: 'IR1', public: false, verified: false });
    expect(result.previousYellow).toBe(yellow);
  });

  it('ignores a card that was already converted and a card from another trainer', () => {
    const result = prepareInternalReview(
      [{ ...yellow, mergedInto: 'IR3' }, { ...yellow, trainerId: 2 }],
      input,
      audit,
    );
    expect(result.record?.level).toBe('jaune');
    expect(result.previousYellow).toBeUndefined();
  });

  it('requires a valid level and a justification', () => {
    expect(prepareInternalReview([], { ...input, level: 'vert' }, audit)).toHaveProperty('error');
    expect(prepareInternalReview([], { ...input, reason: 'Court' }, audit)).toHaveProperty('error');
  });
});
