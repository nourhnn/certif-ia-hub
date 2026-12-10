import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { cityOf } from '../../src/data/real/legacy-dataset';

const require = createRequire(import.meta.url);
const { runScoping } = require('../../server/scoping.cjs');

function fakeDb() {
  const calls: { op: string; table: string; value: unknown }[] = [];
  return {
    calls,
    select: async (table: string, query: string) => (table === 'hub_formations' && query.includes('hs-deal-1') ? [{ id: 'hs-deal-1' }] : []),
    upsert: async (table: string, rows: unknown) => { calls.push({ op: 'upsert', table, value: rows }); },
    remove: async (table: string, filter: string) => { calls.push({ op: 'remove', table, value: filter }); },
  };
}
const amo = { role: 'amo', userId: '00000000-0000-4000-8000-0000000000a1' };
const now = () => new Date('2026-12-10T17:00:00Z');

describe('scoping call held outside the Hub', () => {
  it('records the real date for an AMO', async () => {
    const db = fakeDb();
    await expect(runScoping('mark-done', { formationId: 'hs-deal-1', doneOn: '2026-12-09' }, amo, { db, now })).resolves.toEqual({ status: 'done', doneOn: '2026-12-09' });
    expect(db.calls[0]).toMatchObject({ op: 'upsert', table: 'hub_scoping_calls', value: [{ formation_id: 'hs-deal-1', done_on: '2026-12-09', outside_hub: true, recorded_by: amo.userId }] });
  });
  it('refuses a future date, an unknown formation and a trainer', async () => {
    const db = fakeDb();
    await expect(runScoping('mark-done', { formationId: 'hs-deal-1', doneOn: '2026-12-11' }, amo, { db, now })).rejects.toMatchObject({ httpStatus: 422 });
    await expect(runScoping('mark-done', { formationId: 'hs-deal-9', doneOn: '2026-12-09' }, amo, { db, now })).rejects.toMatchObject({ httpStatus: 404 });
    await expect(runScoping('mark-done', { formationId: 'hs-deal-1', doneOn: '2026-12-09' }, { role: 'formateur', userId: 'x' }, { db, now })).rejects.toMatchObject({ httpStatus: 403 });
    expect(db.calls).toHaveLength(0);
  });
  it('reopens by removing the record', async () => {
    const db = fakeDb();
    await runScoping('reopen', { formationId: 'hs-deal-1' }, amo, { db, now });
    expect(db.calls).toEqual([{ op: 'remove', table: 'hub_scoping_calls', value: 'formation_id=eq.hs-deal-1' }]);
  });
});

describe('session place', () => {
  it('reads the city after a French postal code, and nothing else', () => {
    expect(cityOf("13 Rue d'Helios, 31240 L'Union")).toBe("L'Union");
    expect(cityOf("13 Rue d'Helios")).toBeNull();
    expect(cityOf(null)).toBeNull();
  });
});
