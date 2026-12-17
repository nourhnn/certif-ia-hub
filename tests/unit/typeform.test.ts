import { describe, expect, it } from 'vitest';
import { IntegrationError } from '../../src/data/integrations/contracts';
import { mapTypeform } from '../../src/data/integrations/mappers';
import { importPage, type SyncEntry } from '../../src/data/integrations/sync';
import {
  createTypeformAdapter,
  hubspotSessionKey,
  typeformResponseToRecord,
  type TypeformFormMapping,
  type TypeformResponseItem,
  type TypeformTransport,
} from '../../src/data/integrations/typeform';
import { evaluationVisibility, summarizeSessionEvaluations } from '../../src/domain/evaluations';

// Fictional form and identifiers only.
const mapping: TypeformFormMapping = {
  formId: 'FAKEFORM1',
  recommendationField: 'reco_ref',
  satisfactionField: 'note_ref',
  hidden: { session: 'session_id', trainer: 'trainer_id' },
};
const session = hubspotSessionKey('1000', 1);
function response(id: string, answers: Record<string, number | undefined>, hidden: Record<string, string> = { session_id: session, trainer_id: 'notion:trainer-a' }): TypeformResponseItem {
  return {
    response_id: id,
    token: id,
    submitted_at: '2026-12-12T10:00:00Z',
    hidden,
    answers: Object.entries(answers).filter(([, value]) => value !== undefined).map(([ref, value]) => ({ field: { ref, type: 'opinion_scale' }, type: 'number', number: value })),
  };
}
const policy = { maxAttempts: 3, baseDelayMs: 0, maxDelayMs: 10, sleep: async () => {} };

describe('Typeform evaluation import', () => {
  it('builds stable HubSpot session keys and rejects malformed references', () => {
    expect(hubspotSessionKey('521686884598', 2)).toBe('hubspot:deal:521686884598:slot:2');
    expect(() => hubspotSessionKey('abc', 1)).toThrow(RangeError);
    expect(() => hubspotSessionKey('1', 7)).toThrow(RangeError);
  });

  it('keeps zero as a value and a missing answer as absent', () => {
    const zero = typeformResponseToRecord(response('r1', { reco_ref: 0, note_ref: undefined }), mapping);
    expect(zero.linked).toBe(true);
    if (!zero.linked) return;
    expect(zero.record.payload.recommendationScore).toBe(0);
    expect('satisfaction5' in zero.record.payload).toBe(false);
    expect(mapTypeform(zero.record).data).toEqual({ sessionExternalId: session, trainerExternalId: 'notion:trainer-a', recommendationScore: 0 });
  });

  it('never guesses a session for an unlinked or malformed response', () => {
    expect(typeformResponseToRecord(response('r2', { reco_ref: 9 }, {}), mapping)).toMatchObject({ linked: false, reason: expect.stringMatching(/Session absente/) });
    expect(typeformResponseToRecord(response('r3', { reco_ref: 9 }, { session_id: 'Exae' }), mapping)).toMatchObject({ linked: false });
    expect(typeformResponseToRecord({ ...response('r4', {}), submitted_at: null }, mapping)).toMatchObject({ linked: false });
  });

  it('pages with the before token, retries a rate limit and reports invalid answers', async () => {
    const pages: TypeformResponseItem[][] = [
      [response('a', { reco_ref: 10, note_ref: 5 }), response('b', { reco_ref: 11 })],
      [response('c', { reco_ref: 6, note_ref: 3 })],
    ];
    const calls: Record<string, string>[] = [];
    let throttled = false;
    const transport: TypeformTransport = async (path, query) => {
      expect(path).toBe('/forms/FAKEFORM1/responses');
      calls.push(query);
      if (!throttled) { throttled = true; return { status: 429, headers: { 'retry-after': '0' }, body: null }; }
      return { status: 200, body: { items: query.before ? pages[1] : pages[0] } };
    };
    const unlinked: string[] = [];
    const adapter = createTypeformAdapter({ mapping, transport, pageSize: 2, onUnlinked: item => unlinked.push(item.responseId) });
    const first = await importPage(adapter, mapTypeform, new Map(), policy);
    expect(first.nextCursor).toBe('b');
    expect(first.outcomes.map(outcome => outcome.decision)).toEqual(['insert']);
    expect(unlinked).toEqual(['b']);
    const second = await importPage(adapter, mapTypeform, first.entries, policy, first.nextCursor ?? undefined);
    expect(second.nextCursor).toBeNull();
    expect(calls.at(-1)).toMatchObject({ before: 'b', completed: 'true', page_size: '2' });
    expect(second.entries.size).toBe(2);
  });

  it('replays the same page without duplicates after an interrupted import', async () => {
    const transport: TypeformTransport = async () => ({ status: 200, body: { items: [response('a', { reco_ref: 8 })] } });
    const adapter = createTypeformAdapter({ mapping, transport });
    const first = await importPage(adapter, mapTypeform, new Map<string, SyncEntry>(), policy);
    const replay = await importPage(adapter, mapTypeform, first.entries, policy);
    expect(replay.entries.size).toBe(1);
    expect(replay.outcomes[0]?.decision).toBe('unchanged');
  });

  it('maps authorization failures to explicit errors', async () => {
    const adapter = createTypeformAdapter({ mapping, transport: async () => ({ status: 401, body: null }) });
    await expect(adapter.readPage()).rejects.toMatchObject({ code: 'unauthorized' });
    expect(new IntegrationError('forbidden', 'x').code).toBe('forbidden');
  });
});

describe('session evaluation summary', () => {
  it('separates the /10 average, the statistical NPS and the /5 rating', () => {
    const summary = summarizeSessionEvaluations([
      { recommendationScore: 10, satisfaction5: 5 },
      { recommendationScore: 9 },
      { recommendationScore: 0, satisfaction5: 2 },
      {},
    ]);
    expect(summary.responses).toBe(4);
    expect(summary.recommendation).toEqual({ value: 19 / 3, count: 3 });
    expect(summary.netPromoter.value).toBeCloseTo(100 / 3);
    expect(summary.satisfaction).toEqual({ value: 3.5, count: 2 });
  });

  it('returns null, not zero, when nobody answered', () => {
    const summary = summarizeSessionEvaluations([{}, {}]);
    expect(summary.recommendation.value).toBeNull();
    expect(summary.netPromoter.value).toBeNull();
    expect(summary.satisfaction.value).toBeNull();
  });

  it('keeps the source pending until a real import is verified, then requires AMO approval', () => {
    const summary = summarizeSessionEvaluations([{ recommendationScore: 9 }]);
    expect(evaluationVisibility({ sourceVerified: false, summary, approvedByAmo: true })).toBe('pending-source');
    expect(evaluationVisibility({ sourceVerified: true, summary, approvedByAmo: false })).toBe('awaiting-review');
    expect(evaluationVisibility({ sourceVerified: true, summary, approvedByAmo: true })).toBe('published');
    expect(evaluationVisibility({ sourceVerified: true, summary: summarizeSessionEvaluations([{}]), approvedByAmo: true })).toBe('awaiting-answers');
  });
});
