import { describe, expect, it } from 'vitest';
import {
  assessCandidate,
  candidateDataGaps,
  compareCandidates,
  standingCounts,
  type CandidateFacts,
} from '../../src/domain/staffing';

const free: CandidateFacts = { assigned: false, activeProposal: false, conflict: '', restriction: '', availabilityCovered: true };

describe('staffing candidates', () => {
  it('keeps a trainer with unknown availability as a candidate to verify', () => {
    const result = assessCandidate({ ...free, availabilityCovered: false });
    expect(result.standing).toBe('to-verify');
    expect(result.canPrepare).toBe(false);
    expect(result.detail).toMatch(/inconnue/);
  });

  it('distinguishes a real conflict from unknown availability', () => {
    const result = assessCandidate({ ...free, availabilityCovered: false, conflict: 'Conflit le 11/12' });
    expect(result.standing).toBe('conflict');
    expect(result.detail).toBe('Conflit le 11/12');
  });

  it('reports an internal restriction before any other state', () => {
    expect(assessCandidate({ ...free, conflict: 'x', restriction: 'Statut interne' }).standing).toBe('restricted');
  });

  it('flags existing proposals and assignments without hiding the trainer', () => {
    expect(assessCandidate({ ...free, activeProposal: true }).standing).toBe('proposed');
    expect(assessCandidate({ ...free, assigned: true, activeProposal: true }).standing).toBe('assigned');
  });

  it('only allows preparing a proposal when the trainer is ready', () => {
    expect(assessCandidate(free)).toMatchObject({ standing: 'ready', canPrepare: true });
  });

  it('lists profile fields to complete without treating missing history as an error', () => {
    expect(candidateDataGaps({ skills: [], city: '', rate: undefined })).toEqual(['Expertises', 'Ville', 'TJM']);
    expect(candidateDataGaps({ skills: ['Copilot'], city: 'Toulouse', rate: 0 })).toEqual([]);
    expect(candidateDataGaps({ skills: ['  '], city: 'Lyon', rate: Number.NaN })).toEqual(['Expertises', 'TJM']);
  });

  it('orders ready candidates first, then by score, keeping everyone', () => {
    const list = [
      { id: 'a', assessment: assessCandidate({ ...free, availabilityCovered: false }), score: { total: 90 } },
      { id: 'b', assessment: assessCandidate(free), score: { total: null } },
      { id: 'c', assessment: assessCandidate(free), score: { total: 70 } },
      { id: 'd', assessment: assessCandidate({ ...free, restriction: 'r' }), score: { total: 99 } },
    ];
    expect([...list].sort(compareCandidates).map(item => item.id)).toEqual(['c', 'b', 'a', 'd']);
    expect(standingCounts(list)).toMatchObject({ ready: 2, 'to-verify': 1, restricted: 1 });
  });
});
