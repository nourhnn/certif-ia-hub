'use strict';
const { randomUUID } = require('node:crypto');
/**
 * Google Agenda (contact@certif-ia.fr) → Hub sessions and trainer assignments for one formation.
 * Read-only on the agenda. The agenda is the reference for dates and hours (HubSpot dates go stale).
 *
 * Matching is strict and never guessed:
 * - an event belongs to a client when every significant word of its title is in that client's name
 *   ("EXAE" → "EXAE CONSEIL"); an event matching several clients is reported, not imported;
 * - a client with several formations in the Hub needs an explicit event list from the AMO;
 * - a trainer is resolved only through an AMO-validated email alias; unknown guests are reported.
 * Past sessions stay "Planifiée": an agenda entry does not prove the training took place.
 */
const sessionsCalendar = 'contact@certif-ia.fr';
const internalDomain = '@certif-ia.fr';
const dayMs = 86400000;

function words(value) {
  return String(value || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter(word => word.length >= 3);
}

function titleMatchesClient(title, clientName) {
  const titleWords = words(title), clientWords = new Set(words(clientName));
  return titleWords.length > 0 && titleWords.every(word => clientWords.has(word));
}

/** Date and wall-clock time in Paris, whatever offset the agenda used. */
function parisParts(dateTime) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date(dateTime)).map(part => [part.type, part.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}

function mapEvent(event, formation, observedAt) {
  const timed = Boolean(event.start?.dateTime);
  const start = timed ? parisParts(event.start.dateTime) : { date: event.start?.date, time: null };
  const end = timed && event.end?.dateTime ? parisParts(event.end.dateTime) : { time: null };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(start.date))) return null;
  return {
    source_key: `google-calendar:${event.id}`,
    formation_id: formation.id,
    date: start.date,
    start_time: start.time,
    end_time: end.time && start.time && end.time > start.time ? end.time : null,
    address: event.location ? String(event.location).slice(0, 300) : formation.location ?? null,
    status: event.status === 'cancelled' ? 'Annulée' : 'Planifiée',
    source_observed_at: observedAt,
  };
}

function guests(event) {
  return (event.attendees || [])
    // A trainer may organise the invitation themselves (Sequoia): only Certif-IA addresses are left out.
    .filter(guest => guest.email && !guest.resource && !String(guest.email).toLowerCase().endsWith(internalDomain))
    .map(guest => ({ email: String(guest.email).trim().toLowerCase(), declined: guest.responseStatus === 'declined' }));
}

function calendarLister(accessToken, fetchImpl = fetch) {
  return async function list({ query, timeMin, timeMax }) {
    const items = [];
    let pageToken = '';
    do {
      const params = new URLSearchParams({
        q: query, timeMin, timeMax, singleEvents: 'true', showDeleted: 'true', maxResults: '250',
        fields: 'accessRole,nextPageToken,items(id,status,summary,location,start,end,attendees(email,organizer,resource,responseStatus))',
      });
      if (pageToken) params.set('pageToken', pageToken);
      const response = await fetchImpl(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(sessionsCalendar)}/events?` + params,
        { headers: { Authorization: 'Bearer ' + accessToken }, signal: AbortSignal.timeout(10000) });
      if (response.status === 403 || response.status === 404) throw Object.assign(new Error('Calendar not shared'), { code: 'forbidden' });
      if (response.status === 429) throw Object.assign(new Error('Calendar rate limit'), { code: 'rate-limited' });
      if (!response.ok) throw Object.assign(new Error('Calendar ' + response.status), { code: 'unavailable' });
      const body = await response.json();
      items.push(...(body.items || []));
      items.accessRole = body.accessRole ?? null;
      pageToken = body.nextPageToken || '';
    } while (pageToken);
    return items;
  };
}

// Validated with Nour: the assigned trainer files the programme and the support, once per formation.
const trainerKinds = [['PROGRAMME', 'Programme de formation', -7], ['SUPPORT', 'Support pédagogique', -3]];
const activeAssignment = ['Confirmée', 'Réalisée', 'À revalider'];

function shiftDay(date, days) {
  const value = new Date(date + 'T12:00:00Z');
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

/**
 * Creates the deliverables the assigned trainer must file, so they can deposit from day one.
 * Anchored on the formation's first session with that trainer; existing rows are never touched.
 */
async function ensureTrainerDeliverables(db, formationId, requestedBy) {
  if (!requestedBy) return 0;
  const sessions = await db.select('hub_sessions', `select=id,date,status&formation_id=eq.${formationId}&order=date.asc`);
  const live = sessions.filter(row => row.status !== 'Annulée');
  if (!live.length) return 0;
  const assignments = await db.select('hub_assignments', `select=session_id,trainer_id,status&session_id=in.(${live.map(row => row.id).join(',')})`);
  const trainers = new Map();
  for (const session of live) {
    for (const row of assignments) if (row.session_id === session.id && activeAssignment.includes(row.status) && !trainers.has(row.trainer_id)) trainers.set(row.trainer_id, session);
  }
  if (!trainers.size) return 0;
  const existing = await db.select('hub_deliverables', `select=trainer_id,kind&formation_id=eq.${formationId}`);
  const rows = [];
  for (const [trainerId, session] of trainers) {
    for (const [kind, title, offset] of trainerKinds) {
      if (existing.some(row => row.trainer_id === trainerId && row.kind === kind)) continue;
      rows.push({ id: 'D-' + randomUUID(), formation_id: formationId, session_id: session.id, trainer_id: trainerId, kind, title, due_date: shiftDay(session.date, offset), created_by: requestedBy });
    }
  }
  for (const row of rows) await db.insert('hub_deliverables', row);
  return rows.length;
}

async function readEvents(accessToken, eventIds, fetchImpl) {
  const items = [];
  for (const id of eventIds) {
    const response = await fetchImpl(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(sessionsCalendar)}/events/${encodeURIComponent(id)}?fields=id,status,summary,location,start,end,attendees(email,organizer,resource,responseStatus)`,
      { headers: { Authorization: 'Bearer ' + accessToken }, signal: AbortSignal.timeout(10000) });
    if (response.status === 404 || response.status === 410) continue;
    if (response.status === 403) throw Object.assign(new Error('Calendar not shared'), { code: 'forbidden' });
    if (!response.ok) throw Object.assign(new Error('Calendar ' + response.status), { code: 'unavailable' });
    items.push(await response.json());
  }
  return items;
}

async function importFormationSessions({ formationId, eventIds, requestedBy, db, accessToken, fetchImpl = fetch, now = () => new Date() }) {
  if (!/^hs-deal-\d+$/.test(String(formationId))) throw Object.assign(new Error('Invalid formation'), { code: 'invalid-record' });
  if (eventIds !== undefined && (!Array.isArray(eventIds) || eventIds.length > 50 || !eventIds.every(id => /^[A-Za-z0-9_]+$/.test(String(id))))) throw Object.assign(new Error('Invalid events'), { code: 'invalid-record' });
  const [formation] = await db.select('hub_formations', `select=id,client_id,location&id=eq.${formationId}`);
  if (!formation) throw Object.assign(new Error('Unknown formation'), { code: 'invalid-record' });
  const clients = await db.select('hub_clients', 'select=id,name');
  const client = clients.find(row => row.id === formation.client_id);
  const siblings = await db.select('hub_formations', `select=id&client_id=eq.${encodeURIComponent(formation.client_id)}`);
  if (siblings.length > 1 && !eventIds) return { sessions: 0, assignments: 0, needsEventChoice: true, reason: 'Ce client a plusieurs formations : choisissez les événements à rattacher.' };

  const today = now();
  // Events chosen by the AMO are read one by one: their title may not carry the client's name.
  const events = eventIds ? await readEvents(accessToken, eventIds, fetchImpl) : await calendarLister(accessToken, fetchImpl)({
    query: words(client.name)[0] ?? client.name,
    timeMin: new Date(today.getTime() - 180 * dayMs).toISOString(),
    timeMax: new Date(today.getTime() + 365 * dayMs).toISOString(),
  });
  // Free/busy access hides titles and guests: an empty import would look like "no session".
  if (events.accessRole === 'freeBusyReader') throw Object.assign(new Error('Calendar shared as free/busy only'), { code: 'free-busy-only' });
  const ambiguous = [], kept = [];
  for (const event of events) {
    if (eventIds && !eventIds.includes(event.id)) continue;
    if (eventIds) { kept.push(event); continue; }
    const owners = clients.filter(row => titleMatchesClient(event.summary, row.name));
    if (!owners.some(row => row.id === client.id)) continue;
    if (owners.length > 1) { ambiguous.push(event.id); continue; }
    kept.push(event);
  }

  const observedAt = today.toISOString();
  const sessions = kept.map(event => mapEvent(event, formation, observedAt)).filter(Boolean);
  await db.upsert('hub_sessions', sessions, 'source_key');
  const keys = sessions.map(row => row.source_key);
  const stored = keys.length ? await db.select('hub_sessions', `select=id,source_key&source_key=in.(${keys.map(key => `"${key}"`).join(',')})`) : [];
  const sessionIds = new Map(stored.map(row => [row.source_key, row.id]));

  const aliasRows = await db.select('hub_trainer_aliases', 'select=value,trainer_id&kind=eq.email');
  const aliases = new Map(aliasRows.map(row => [row.value, row.trainer_id]));
  const existing = sessionIds.size ? await db.select('hub_assignments', `select=id,session_id,trainer_id,source,status&session_id=in.(${[...sessionIds.values()].join(',')})`) : [];
  const assignments = [], unresolvedGuests = new Set(), seen = new Set();
  let declined = 0;
  for (const event of kept) {
    const sessionId = sessionIds.get(`google-calendar:${event.id}`);
    if (sessionId === undefined) continue;
    for (const guest of guests(event)) {
      const trainerId = aliases.get(guest.email);
      if (trainerId === undefined) { unresolvedGuests.add(guest.email); continue; }
      // Rule from Nour (15 Dec 2026): a trainer's address on the invitation means staffed, whatever the RSVP.
      if (guest.declined) declined += 1;
      // An assignment made in the Hub is never overwritten by the agenda.
      if (existing.some(row => row.session_id === sessionId && row.trainer_id === trainerId && row.source === 'hub')) continue;
      const id = `cal-${event.id}-${trainerId}`;
      seen.add(id);
      assignments.push({ id, session_id: sessionId, trainer_id: trainerId, status: event.status === 'cancelled' ? 'Annulée' : 'Confirmée', source: 'agenda' });
    }
  }
  await db.upsert('hub_assignments', assignments);
  // A trainer removed from the invitation is not silently kept as confirmed.
  const removed = existing.filter(row => row.source === 'agenda' && !seen.has(row.id) && !['Annulée', 'Remplacée', 'À revalider'].includes(row.status));
  for (const row of removed) await db.update('hub_assignments', `id=eq.${encodeURIComponent(row.id)}`, { status: 'À revalider' });

  const deliverablesCreated = await ensureTrainerDeliverables(db, formation.id, requestedBy);

  return {
    deliverablesCreated,
    // Diagnostics without content: a calendar shared as free/busy only returns events without titles.
    accessRole: events.accessRole ?? null,
    eventsSeen: events.length,
    eventsWithoutTitle: events.filter(event => !event.summary).length,
    sessions: sessions.length,
    cancelled: sessions.filter(row => row.status === 'Annulée').length,
    assignments: assignments.length,
    toRevalidate: removed.length,
    declined,
    ambiguousEvents: ambiguous.length,
    unresolvedGuests: [...unresolvedGuests],
  };
}

module.exports = { importFormationSessions, titleMatchesClient, mapEvent, guests, parisParts };
