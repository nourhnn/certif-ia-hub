'use strict';
/**
 * Trainer Google Agenda, read as free/busy only.
 * The trainer shares their calendar with the Hub service account ("See only free/busy"), then
 * gives its address in the Hub. The server checks the share, keeps the address, and answers busy
 * windows only: no title, place, guest or description ever leaves Google.
 */
const { googleConfig } = require('./google-auth.cjs');

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const dayMs = 86_400_000;

function fail(httpStatus, message, code) { return Object.assign(new Error(message), { httpStatus, code }); }

function normalizeCalendarId(value) {
  const id = String(value || '').trim().toLowerCase();
  if (!emailPattern.test(id) || id.length > 254) throw fail(422, 'Adresse Google Agenda invalide.', 'invalid-calendar');
  if (id === googleConfig.serviceAccount) throw fail(422, 'Indiquez l’adresse de votre agenda, pas celle du Hub.', 'invalid-calendar');
  return id;
}

const parisParts = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
function paris(ms) {
  const p = Object.fromEntries(parisParts.formatToParts(new Date(ms)).map(part => [part.type, part.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}
function nextParisDay(date) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
}

/** Splits busy intervals into Paris-day windows { date, start, end, status: 'busy' }. */
function busyWindows(intervals) {
  const windows = [];
  for (const interval of intervals || []) {
    const startMs = Date.parse(interval?.start), endMs = Date.parse(interval?.end);
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) continue;
    const from = paris(startMs), to = paris(endMs);
    let date = from.date;
    for (let guard = 0; guard < 120 && date <= to.date; guard += 1) {
      const start = date === from.date ? from.time : '00:00';
      const end = date === to.date ? to.time : '24:00';
      if (end > start && !(date === to.date && to.time === '00:00' && date !== from.date)) windows.push({ date, start, end, status: 'busy' });
      date = nextParisDay(date);
    }
  }
  return windows;
}

async function freeBusy({ calendarIds, timeMin, timeMax, accessToken, fetchImpl = fetch }) {
  const response = await fetchImpl('https://www.googleapis.com/calendar/v3/freeBusy', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/json' },
    body: JSON.stringify({ timeMin, timeMax, timeZone: 'Europe/Paris', items: calendarIds.map(id => ({ id })) }),
    signal: AbortSignal.timeout(10000),
  });
  if (response.status === 401 || response.status === 403) throw fail(503, 'Accès Google refusé.', 'forbidden');
  if (!response.ok) throw fail(503, 'Google Agenda indisponible.', 'unavailable');
  const body = await response.json();
  return body?.calendars || {};
}

/** A calendar answers busy times only once it is shared with the service account. */
function shareState(entry) {
  if (!entry) return 'error';
  const reasons = (entry.errors || []).map(error => error?.reason);
  if (reasons.includes('notFound') || reasons.includes('forbidden')) return 'not-shared';
  if (reasons.length) return 'error';
  return 'connected';
}

function range(now, { pastDays = 14, futureDays = 120 } = {}) {
  return { timeMin: new Date(now - pastDays * dayMs).toISOString(), timeMax: new Date(now + futureDays * dayMs).toISOString() };
}

async function connectCalendar({ caller, body, db, accessToken, fetchImpl = fetch, now = Date.now() }) {
  if (caller.role !== 'formateur') throw fail(403, 'Réservé aux formateurs.');
  const calendarId = normalizeCalendarId(body?.calendarId);
  const calendars = await freeBusy({ calendarIds: [calendarId], ...range(now, { pastDays: 0, futureDays: 7 }), accessToken, fetchImpl });
  const status = shareState(calendars[calendarId]);
  if (status === 'not-shared') {
    throw fail(409, 'Le Hub ne voit pas encore cet agenda. Vérifiez le partage « libre/occupé » avec l’adresse du Hub, puis réessayez dans une minute.', 'not-shared');
  }
  if (status !== 'connected') throw fail(502, 'Google n’a pas pu vérifier cet agenda. Réessayez plus tard.', 'error');
  const stamp = new Date(now).toISOString();
  await db.upsert('hub_trainer_calendars', [{ trainer_id: caller.trainerId, calendar_id: calendarId, status, checked_at: stamp, connected_by: caller.userId, updated_at: stamp }], 'trainer_id');
  return { status, calendarId };
}

async function disconnectCalendar({ caller, db }) {
  if (caller.role !== 'formateur') throw fail(403, 'Réservé aux formateurs.');
  await db.remove('hub_trainer_calendars', `trainer_id=eq.${caller.trainerId}`);
  return { status: 'disconnected' };
}

/**
 * Busy windows of the caller (trainer) or of every connected trainer (AMO).
 * The calendar address is returned to its own trainer only.
 */
async function readCalendars({ caller, db, accessToken, fetchImpl = fetch, now = Date.now() }) {
  const filter = caller.role === 'formateur' ? `&trainer_id=eq.${caller.trainerId}` : '';
  const rows = await db.select('hub_trainer_calendars', 'select=trainer_id,calendar_id,status,checked_at' + filter);
  const span = range(now);
  const result = { checkedAt: new Date(now).toISOString(), validUntil: new Date(now + 6 * 3_600_000).toISOString(), timeMin: span.timeMin, timeMax: span.timeMax, trainers: [] };
  if (!rows.length) return result;
  let calendars = {};
  let googleError = null;
  if (accessToken) {
    try { calendars = await freeBusy({ calendarIds: rows.slice(0, 50).map(row => row.calendar_id), ...span, accessToken, fetchImpl }); }
    catch (error) { googleError = error?.code || 'unavailable'; }
  } else googleError = 'unavailable';
  for (const row of rows) {
    const entry = calendars[row.calendar_id];
    const status = googleError ? 'unavailable' : shareState(entry);
    result.trainers.push({
      trainerId: row.trainer_id,
      status,
      ...(caller.role === 'formateur' ? { calendarId: row.calendar_id } : {}),
      windows: status === 'connected' ? busyWindows(entry.busy) : [],
    });
  }
  return result;
}

module.exports = { connectCalendar, disconnectCalendar, readCalendars, busyWindows, normalizeCalendarId, shareState, serviceAccountEmail: googleConfig.serviceAccount };
