import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);
const { importFormationSessions, titleMatchesClient, mapEvent, parisParts } = require('../../server/import/calendar.cjs');

const formation = { id: 'hs-deal-1', client_id: 'hs-company-1', location: 'Adresse HubSpot' };
const event = (id: string, extra: Record<string, unknown> = {}) => ({
  id, status: 'confirmed', summary: 'ACME', location: '1 rue Test',
  start: { dateTime: '2026-12-08T09:30:00+01:00' }, end: { dateTime: '2026-12-08T17:30:00+01:00' },
  attendees: [{ email: 'contact@certif-ia.fr', organizer: true }, { email: 'Trainer@Example.test', responseStatus: 'needsAction' }],
  ...extra,
});

type Row = Record<string, unknown>;
function fakeDb(tables: Record<string, Row[]>) {
  const writes: { table: string; rows: unknown }[] = [];
  return {
    writes,
    select: async (table: string, query: string) => {
      const rows = tables[table] ?? [];
      const eq = /(\w+)=eq\.([^&]+)/.exec(query);
      return eq ? rows.filter(row => String(row[eq[1]!]) === decodeURIComponent(eq[2]!)) : rows;
    },
    upsert: async (table: string, rows: Row[]) => {
      writes.push({ table, rows });
      if (table === 'hub_sessions') tables.hub_sessions = rows.map((row, index) => ({ ...row, id: 10 + index }));
    },
    update: async (table: string, filter: string, patch: Row) => { writes.push({ table, rows: { filter, patch } }); },
  };
}
const calendar = (items: unknown[]) => async () => ({ ok: true, status: 200, json: async () => ({ items }) });

describe('agenda import', () => {
  it('matches a client only when every word of the title is in its name', () => {
    expect(titleMatchesClient('EXAE', 'EXAE CONSEIL')).toBe(true);
    expect(titleMatchesClient('Call interne', 'EXAE CONSEIL')).toBe(false);
    expect(titleMatchesClient('', 'EXAE CONSEIL')).toBe(false);
  });

  it('keeps Paris wall-clock hours and the agenda address', () => {
    expect(parisParts('2026-12-08T08:30:00Z')).toEqual({ date: '2026-12-08', time: '09:30' });
    const row = mapEvent(event('e1'), formation, 'now');
    expect(row).toMatchObject({ source_key: 'google-calendar:e1', date: '2026-12-08', start_time: '09:30', end_time: '17:30', address: '1 rue Test', status: 'Planifiée' });
    expect(mapEvent(event('e2', { status: 'cancelled' }), formation, 'now').status).toBe('Annulée');
  });

  it('imports sessions, assigns only alias-resolved guests and reports the rest', async () => {
    const db = fakeDb({
      hub_formations: [formation], hub_clients: [{ id: 'hs-company-1', name: 'ACME Conseil' }],
      hub_trainer_aliases: [{ kind: 'email', value: 'trainer@example.test', trainer_id: 7 }], hub_assignments: [],
    });
    const result = await importFormationSessions({ formationId: 'hs-deal-1', db, accessToken: 't', fetchImpl: calendar([
      event('e1'), event('e2', { attendees: [{ email: 'stranger@example.test' }] }), event('e3', { summary: 'Point interne' }),
    ]), now: () => new Date('2026-12-10T12:00:00Z') });
    expect(result).toMatchObject({ sessions: 2, assignments: 1, unresolvedGuests: ['stranger@example.test'], ambiguousEvents: 0 });
    const assignments = db.writes.find(write => write.table === 'hub_assignments')!.rows;
    expect(assignments).toEqual([{ id: 'cal-e1-7', session_id: 10, trainer_id: 7, status: 'Confirmée', source: 'agenda' }]);
  });

  it('asks the AMO to choose events when the client has several formations', async () => {
    const db = fakeDb({ hub_formations: [formation, { id: 'hs-deal-2', client_id: 'hs-company-1' }], hub_clients: [{ id: 'hs-company-1', name: 'ACME' }] });
    const result = await importFormationSessions({ formationId: 'hs-deal-1', db, accessToken: 't', fetchImpl: calendar([event('e1')]) });
    expect(result).toMatchObject({ sessions: 0, needsEventChoice: true });
    expect(db.writes).toHaveLength(0);
  });

  it('marks an agenda assignment whose guest was removed as to revalidate', async () => {
    const db = fakeDb({
      hub_formations: [formation], hub_clients: [{ id: 'hs-company-1', name: 'ACME' }], hub_trainer_aliases: [],
      hub_assignments: [{ id: 'cal-e1-7', session_id: 10, trainer_id: 7, source: 'agenda', status: 'Confirmée' }],
    });
    const result = await importFormationSessions({ formationId: 'hs-deal-1', db, accessToken: 't', fetchImpl: calendar([event('e1', { attendees: [] })]) });
    expect(result.toRevalidate).toBe(1);
    expect(db.writes.at(-1)).toEqual({ table: 'hub_assignments', rows: { filter: 'id=eq.cal-e1-7', patch: { status: 'À revalider' } } });
  });

  it('refuses a free/busy-only share instead of reporting no session', async () => {
    const db = fakeDb({ hub_formations: [formation], hub_clients: [{ id: 'hs-company-1', name: 'ACME' }] });
    const fetchImpl = async () => ({ ok: true, status: 200, json: async () => ({ accessRole: 'freeBusyReader', items: [] }) });
    await expect(importFormationSessions({ formationId: 'hs-deal-1', db, accessToken: 't', fetchImpl })).rejects.toMatchObject({ code: 'free-busy-only' });
  });

  it('refuses to run when the agenda is not shared', async () => {
    const db = fakeDb({ hub_formations: [formation], hub_clients: [{ id: 'hs-company-1', name: 'ACME' }] });
    await expect(importFormationSessions({ formationId: 'hs-deal-1', db, accessToken: 't', fetchImpl: async () => ({ ok: false, status: 404 }) })).rejects.toMatchObject({ code: 'forbidden' });
  });
});

describe('trainer deliverables after an agenda import', () => {
  it('creates programme and support once per formation for the assigned trainer', async () => {
    const inserted: Record<string, unknown>[] = [];
    const tables: Record<string, Record<string, unknown>[]> = {
      hub_formations: [formation], hub_clients: [{ id: 'hs-company-1', name: 'ACME' }],
      hub_trainer_aliases: [{ kind: 'email', value: 'trainer@example.test', trainer_id: 7 }], hub_assignments: [], hub_deliverables: [],
    };
    const base = fakeDb(tables);
    const db = {
      ...base,
      select: async (table: string, query: string) => {
        if (table === 'hub_assignments' && query.includes('status')) return [{ session_id: 10, trainer_id: 7, status: 'Confirmée' }, { session_id: 11, trainer_id: 7, status: 'Confirmée' }];
        if (table === 'hub_sessions' && query.includes('formation_id')) return [{ id: 10, date: '2026-12-08', status: 'Planifiée' }, { id: 11, date: '2027-01-05', status: 'Planifiée' }];
        return base.select(table, query);
      },
      insert: async (_table: string, row: Record<string, unknown>) => { inserted.push(row); return [row]; },
    };
    const result = await importFormationSessions({ formationId: 'hs-deal-1', requestedBy: 'u-1', db, accessToken: 't', fetchImpl: calendar([event('e1')]), now: () => new Date('2026-12-10T12:00:00Z') });
    expect(result.deliverablesCreated).toBe(2);
    expect(inserted.map(row => [row.kind, row.session_id, row.trainer_id, row.due_date, row.created_by])).toEqual([['PROGRAMME', 10, 7, '2026-12-01', 'u-1'], ['SUPPORT', 10, 7, '2026-12-05', 'u-1']]);
  });
});

describe('invitation rule', () => {
  it('a trainer invited by address is staffed even if the invitation was declined', async () => {
    const db = fakeDb({
      hub_formations: [formation], hub_clients: [{ id: 'hs-company-1', name: 'ACME' }],
      hub_trainer_aliases: [{ kind: 'email', value: 'trainer@example.test', trainer_id: 7 }], hub_assignments: [],
    });
    const result = await importFormationSessions({ formationId: 'hs-deal-1', eventIds: ['e1'], db, accessToken: 't',
      fetchImpl: async () => ({ ok: true, status: 200, json: async () => event('e1', { attendees: [{ email: 'trainer@example.test', responseStatus: 'declined' }] }) }) });
    expect(result).toMatchObject({ assignments: 1, declined: 1 });
  });
});

describe('invités de l’agenda', () => {
  it('garde un formateur organisateur de l’invitation et écarte les adresses Certif-IA', () => {
    const { guests } = require('../../server/import/calendar.cjs');
    const list = guests({ attendees: [
      { email: 'contact@certif-ia.fr', self: true },
      { email: 'Laurent@Trainer.test', organizer: true, responseStatus: 'accepted' },
      { email: 'salle@resource.test', resource: true },
    ] });
    expect(list).toEqual([{ email: 'laurent@trainer.test', declined: false }]);
  });
});
