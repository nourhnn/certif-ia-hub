import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);
const { connectCalendar, disconnectCalendar, readCalendars, busyWindows, normalizeCalendarId } = require('../../server/calendar-link.cjs');

const trainer = { role: 'formateur', trainerId: 2, userId: '00000000-0000-4000-8000-000000000002' };
const amo = { role: 'amo', trainerId: null, userId: '00000000-0000-4000-8000-0000000000a1' };
const now = Date.parse('2026-12-21T15:00:00Z');

function fakeDb(rows: Record<string, unknown>[] = []) {
  const calls: { op: string; table: string; value: unknown }[] = [];
  return {
    calls,
    select: async (_table: string, query: string) => rows.filter(row => !query.includes('trainer_id=eq.') || query.includes(`trainer_id=eq.${row.trainer_id}`)),
    upsert: async (table: string, value: unknown) => { calls.push({ op: 'upsert', table, value }); },
    remove: async (table: string, value: unknown) => { calls.push({ op: 'remove', table, value }); },
  };
}
function google(calendars: Record<string, unknown>, status = 200) {
  const requests: { url: string; body: { items: unknown } }[] = [];
  const fetchImpl = async (url: string, init: RequestInit) => {
    requests.push({ url, body: JSON.parse(String(init.body)) });
    return new Response(JSON.stringify({ calendars }), { status });
  };
  return { fetchImpl, requests };
}

describe('Google Agenda free/busy link', () => {
  it('splits busy intervals into Paris windows, across midnight', () => {
    expect(busyWindows([
      { start: '2026-12-22T08:00:00Z', end: '2026-12-22T10:30:00Z' },
      { start: '2026-12-23T21:00:00Z', end: '2026-12-24T09:00:00Z' },
    ])).toEqual([
      { date: '2026-12-22', start: '09:00', end: '11:30', status: 'busy' },
      { date: '2026-12-23', start: '22:00', end: '24:00', status: 'busy' },
      { date: '2026-12-24', start: '00:00', end: '10:00', status: 'busy' },
    ]);
  });

  it('ends an all-day block at midnight without an empty next day', () => {
    expect(busyWindows([{ start: '2026-12-24T23:00:00Z', end: '2026-12-25T23:00:00Z' }]))
      .toEqual([{ date: '2026-12-25', start: '00:00', end: '24:00', status: 'busy' }]);
  });

  it('refuses an invalid address and the Hub address itself', () => {
    expect(() => normalizeCalendarId('pas-un-mail')).toThrow();
    expect(() => normalizeCalendarId('hub-beta-reader@certif-ia-hub.iam.gserviceaccount.com')).toThrow();
    expect(normalizeCalendarId('  Stan@Gmail.com ')).toBe('stan@gmail.com');
  });

  it('links a shared calendar for the calling trainer only', async () => {
    const db = fakeDb();
    const { fetchImpl, requests } = google({ 'stan@gmail.com': { busy: [] } });
    const result = await connectCalendar({ caller: trainer, body: { calendarId: 'stan@gmail.com', trainerId: 99 }, db, accessToken: 't', fetchImpl, now });
    expect(result).toEqual({ status: 'connected', calendarId: 'stan@gmail.com' });
    expect(requests[0].body.items).toEqual([{ id: 'stan@gmail.com' }]);
    expect((db.calls[0].value as Record<string, unknown>[])[0]).toMatchObject({ trainer_id: 2, calendar_id: 'stan@gmail.com', status: 'connected' });
  });

  it('explains a calendar that is not shared yet and stores nothing', async () => {
    const db = fakeDb();
    const { fetchImpl } = google({ 'stan@gmail.com': { errors: [{ domain: 'global', reason: 'notFound' }], busy: [] } });
    await expect(connectCalendar({ caller: trainer, body: { calendarId: 'stan@gmail.com' }, db, accessToken: 't', fetchImpl, now }))
      .rejects.toMatchObject({ httpStatus: 409, code: 'not-shared' });
    expect(db.calls).toEqual([]);
  });

  it('keeps connect and disconnect for trainers', async () => {
    const { fetchImpl } = google({});
    await expect(connectCalendar({ caller: amo, body: { calendarId: 'a@b.fr' }, db: fakeDb(), accessToken: 't', fetchImpl, now })).rejects.toMatchObject({ httpStatus: 403 });
    const db = fakeDb();
    await disconnectCalendar({ caller: trainer, db });
    expect(db.calls).toEqual([{ op: 'remove', table: 'hub_trainer_calendars', value: 'trainer_id=eq.2' }]);
  });

  it('answers busy windows only, and the address to its own trainer only', async () => {
    const rows = [{ trainer_id: 2, calendar_id: 'stan@gmail.com', status: 'connected' }, { trainer_id: 5, calendar_id: 'ellina@gmail.com', status: 'connected' }];
    const busy = { 'stan@gmail.com': { busy: [{ start: '2026-12-22T08:00:00Z', end: '2026-12-22T09:00:00Z' }] }, 'ellina@gmail.com': { errors: [{ reason: 'notFound' }] } };
    const forAmo = await readCalendars({ caller: amo, db: fakeDb(rows), accessToken: 't', fetchImpl: google(busy).fetchImpl, now });
    expect(forAmo.trainers).toEqual([
      { trainerId: 2, status: 'connected', windows: [{ date: '2026-12-22', start: '09:00', end: '10:00', status: 'busy' }] },
      { trainerId: 5, status: 'not-shared', windows: [] },
    ]);
    const forTrainer = await readCalendars({ caller: trainer, db: fakeDb(rows), accessToken: 't', fetchImpl: google(busy).fetchImpl, now });
    expect(forTrainer.trainers).toHaveLength(1);
    expect(forTrainer.trainers[0]).toMatchObject({ trainerId: 2, calendarId: 'stan@gmail.com' });
  });

  it('marks calendars unavailable when Google cannot be reached', async () => {
    const rows = [{ trainer_id: 2, calendar_id: 'stan@gmail.com', status: 'connected' }];
    const result = await readCalendars({ caller: trainer, db: fakeDb(rows), accessToken: null, now });
    expect(result.trainers[0]).toMatchObject({ status: 'unavailable', windows: [] });
  });
});
