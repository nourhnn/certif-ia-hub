'use strict';
/**
 * Bulk linking, in two steps the AMO controls.
 * 1. proposeLinks: read-only. For every won AMO deal with a training since the scope date, propose the
 *    client's Drive folder, the agenda events of its sessions and the trainer profile. Nothing is written.
 * 2. applyLink: one deal at a time, with the choices the AMO validated: aliases, folder, deal import,
 *    Drive documents and agenda sessions. A deal without a folder is imported and shown as such.
 * Matching only proposes; a weak or ambiguous match is left for the AMO to choose.
 */
const { importDeals, normalizeLabel } = require('./hubspot.cjs');
const { importFormationDocuments } = require('./drive.cjs');
const { importFormationSessions } = require('./calendar.cjs');

const clientsFolderId = process.env.HUB_DRIVE_CLIENTS_FOLDER_ID || '1GXqUrNXQtxutvRZS4Bh5_bXRT9usUI1n';
const amoPipeline = process.env.HUB_HUBSPOT_AMO_PIPELINE || '3719944390';
const sessionsCalendar = 'contact@certif-ia.fr';
const internalDomain = '@certif-ia.fr';
// Q1 2027 scope (Nour, 15 Dec 2026): formations held from this date, plus the beta trainers' current relations.
const scopeStart = process.env.HUB_SCOPE_START || '2026-12-15';
const betaTrainers = new Set((process.env.HUB_BETA_TRAINERS || '1,2,5,6,27').split(',').map(Number));
// Words that say nothing about which client it is.
const noise = new Set(['cabinet', 'conseil', 'conseils', 'expertise', 'expertises', 'expert', 'experts', 'comptable', 'comptables', 'associes',
  'associe', 'groupe', 'group', 'session', 'sas', 'sarl', 'and', 'des', 'les', 'formation', 'formations', 'visio', 'audit', 'societe', 'ec', 'et', 'de', 'la', 'le']);

function words(value) {
  return String(value || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .split(/[^a-z0-9]+/).filter(word => word.length >= 2 && !/^\d+$/.test(word) && !noise.has(word));
}

/** 0..1 — share of the shorter name's distinctive words found in the other name (prefixes count). */
function nameScore(a, b) {
  const left = [...new Set(words(a))], right = [...new Set(words(b))];
  if (!left.length || !right.length) return 0;
  const [short, long] = left.length <= right.length ? [left, right] : [right, left];
  const hit = short.filter(word => long.some(other => other === word || (word.length >= 4 && other.startsWith(word)) || (other.length >= 4 && word.startsWith(other)))).length;
  return Math.round(hit / short.length * 100) / 100;
}

function bestOf(candidates) {
  const sorted = candidates.filter(item => item.score > 0).sort((a, b) => b.score - a.score);
  const [top, second] = sorted;
  return { ranked: sorted, suggested: top && top.score >= 0.6 && (!second || second.score < top.score) ? top : null };
}

async function json(fetchImpl, url, init, label) {
  const response = await fetchImpl(url, { ...init, signal: AbortSignal.timeout(15000) });
  if (response.status === 401 || response.status === 403 || response.status === 404) throw Object.assign(new Error(label + ' refused'), { code: 'forbidden', source: label });
  if (response.status === 429) throw Object.assign(new Error(label + ' rate limit'), { code: 'rate-limited', source: label });
  if (!response.ok) {
    // HubSpot explains a refused search in a short category; keep it, never the payload.
    const reason = await response.json().then(body => String(body?.category || body?.subCategory || '').slice(0, 60)).catch(() => '');
    throw Object.assign(new Error(label + ' ' + response.status), { code: 'unavailable', source: label, detail: `${response.status}${reason ? ' ' + reason : ''} ${new URL(url).pathname.split('/').slice(0, 5).join('/')}` });
  }
  return response.json();
}

async function wonDeals({ token, since, fetchImpl }) {
  const headers = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };
  const deals = [];
  let after;
  do {
    const body = await json(fetchImpl, 'https://api.hubapi.com/crm/v3/objects/deals/search', { method: 'POST', headers, body: JSON.stringify({
      filterGroups: [{ filters: [
        { propertyName: 'pipeline', operator: 'EQ', value: amoPipeline },
        { propertyName: 'hs_is_closed_won', operator: 'EQ', value: 'true' },
        // Date properties are filtered with a midnight-UTC timestamp in milliseconds.
        { propertyName: 'date_de_formation', operator: 'GTE', value: String(Date.parse(since + 'T00:00:00Z')) },
      ] }],
      properties: ['dealname', 'date_de_formation', 'nom_du_formateur_2', 'nom_de_la_formation_2'],
      sorts: [{ propertyName: 'date_de_formation', direction: 'ASCENDING' }], limit: 100, after,
    }) }, 'HubSpot');
    deals.push(...(body.results || []));
    after = body.paging?.next?.after;
  } while (after && deals.length < 500);
  if (!deals.length) return [];
  const links = await json(fetchImpl, 'https://api.hubapi.com/crm/v4/associations/deals/companies/batch/read', { method: 'POST', headers,
    body: JSON.stringify({ inputs: deals.map(deal => ({ id: String(deal.id) })) }) }, 'HubSpot');
  const companyOf = new Map((links.results || []).map(row => [String(row.from?.id), String(row.to?.[0]?.toObjectId ?? '')]));
  const companyIds = [...new Set([...companyOf.values()].filter(id => /^\d+$/.test(id)))];
  const names = new Map();
  for (let index = 0; index < companyIds.length; index += 100) {
    const batch = await json(fetchImpl, 'https://api.hubapi.com/crm/v3/objects/companies/batch/read', { method: 'POST', headers,
      body: JSON.stringify({ properties: ['name'], inputs: companyIds.slice(index, index + 100).map(id => ({ id })) }) }, 'HubSpot');
    for (const company of batch.results || []) names.set(String(company.id), company.properties?.name ?? null);
  }
  return deals.map(deal => ({
    dealId: String(deal.id), dealName: deal.properties?.dealname?.trim() || null,
    companyName: names.get(companyOf.get(String(deal.id))) ?? null,
    date: deal.properties?.date_de_formation ?? null,
    trainerLabel: deal.properties?.nom_du_formateur_2?.trim() || null,
    title: deal.properties?.nom_de_la_formation_2?.trim() || null,
  }));
}

async function clientFolders({ accessToken, fetchImpl }) {
  const folders = [];
  let pageToken = '';
  do {
    const query = new URLSearchParams({ q: `'${clientsFolderId}' in parents and trashed = false and mimeType = 'application/vnd.google-apps.folder'`,
      fields: 'nextPageToken,files(id,name)', pageSize: '200', supportsAllDrives: 'true', includeItemsFromAllDrives: 'true' });
    if (pageToken) query.set('pageToken', pageToken);
    const body = await json(fetchImpl, 'https://www.googleapis.com/drive/v3/files?' + query, { headers: { Authorization: 'Bearer ' + accessToken } }, 'Google Drive');
    folders.push(...(body.files || []).map(file => ({ id: file.id, name: String(file.name).replace(/\s*✅\s*/g, '').trim() })));
    pageToken = body.nextPageToken || '';
  } while (pageToken);
  return folders.filter(folder => !/^\d{4}$/.test(folder.name));
}

async function agendaEvents({ accessToken, since, fetchImpl, now }) {
  const events = [];
  let pageToken = '';
  const timeMax = new Date(now().getTime() + 240 * 86400000).toISOString();
  do {
    const query = new URLSearchParams({ timeMin: new Date(since + 'T00:00:00Z').toISOString(), timeMax, singleEvents: 'true', maxResults: '250',
      fields: 'accessRole,nextPageToken,items(id,status,summary,start,attendees(email,organizer,resource))' });
    if (pageToken) query.set('pageToken', pageToken);
    const body = await json(fetchImpl, `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(sessionsCalendar)}/events?` + query, { headers: { Authorization: 'Bearer ' + accessToken } }, 'Google Agenda');
    if (body.accessRole === 'freeBusyReader') throw Object.assign(new Error('Calendar shared as free/busy only'), { code: 'free-busy-only', source: 'Google Agenda' });
    events.push(...(body.items || []).filter(item => item.status !== 'cancelled' && item.summary));
    pageToken = body.nextPageToken || '';
  } while (pageToken && events.length < 3000);
  return events.map(event => ({
    id: event.id, summary: String(event.summary).slice(0, 120),
    date: (event.start?.dateTime || event.start?.date || '').slice(0, 10),
    guests: (event.attendees || []).filter(guest => guest.email && !guest.organizer && !guest.resource && !String(guest.email).toLowerCase().endsWith(internalDomain)).map(guest => String(guest.email).toLowerCase()),
  }));
}

async function proposeLinks({ db, hubspotToken, accessToken, since = '2026-11-01', fetchImpl = fetch, now = () => new Date() }) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(since)) throw Object.assign(new Error('Invalid scope'), { code: 'invalid-record' });
  const [deals, folders, events, profiles, aliasRows, formations] = await Promise.all([
    wonDeals({ token: hubspotToken, since, fetchImpl }),
    clientFolders({ accessToken, fetchImpl }),
    agendaEvents({ accessToken, since, fetchImpl, now }),
    db.select('hub_trainer_profiles', 'select=trainer_id,display_name,preferred_name'),
    db.select('hub_trainer_aliases', 'select=kind,value,trainer_id'),
    db.select('hub_formations', 'select=id,drive_folder_id'),
  ]);
  const aliasOf = (kind, value) => aliasRows.find(row => row.kind === kind && row.value === value)?.trainer_id ?? null;
  const linkedFolder = new Map(formations.map(row => [row.id, row.drive_folder_id]));
  const usedFolders = new Set();
  const rows = deals.map(deal => {
    const names = [deal.companyName, deal.dealName].filter(Boolean);
    const score = label => Math.max(0, ...names.map(name => nameScore(name, label)));
    const folder = bestOf(folders.map(item => ({ id: item.id, name: item.name, score: score(item.name) })));
    const current = linkedFolder.get(`hs-deal-${deal.dealId}`) ?? null;
    const suggestedFolder = current ?? folder.suggested?.id ?? null;
    if (suggestedFolder) usedFolders.add(suggestedFolder);
    // The first trainer named on the deal: the beta staffs one trainer per formation.
    const label = deal.trainerLabel?.split(/[;,]/)[0]?.trim() || null;
    const known = label ? aliasOf('hubspot_name', normalizeLabel(label)) : null;
    const trainer = known ?? (label ? bestOf(profiles.map(profile => ({ id: profile.trainer_id, score: Math.max(nameScore(profile.display_name, label), nameScore(profile.preferred_name, label)) }))).suggested?.id ?? null : null);
    const matched = events.map(event => ({ ...event, score: score(event.summary) })).filter(event => event.score >= 0.6)
      .sort((a, b) => a.date.localeCompare(b.date)).slice(0, 12);
    return {
      ...deal, trainerLabel: label, multipleTrainers: Boolean(deal.trainerLabel && /[;,]/.test(deal.trainerLabel)),
      folderCandidates: folder.ranked.slice(0, 5), suggestedFolderId: suggestedFolder, folderAlreadyLinked: Boolean(current),
      suggestedTrainerId: trainer, trainerAlreadyLinked: known !== null,
      trainerEmails: profiles.length ? Object.fromEntries(profiles.map(profile => [profile.trainer_id, aliasRows.some(row => row.kind === 'email' && row.trainer_id === profile.trainer_id)])) : {},
      events: matched.map(event => ({ id: event.id, date: event.date, summary: event.summary, score: event.score,
        guests: event.guests.map(email => ({ email, trainerId: aliasOf('email', email) })) })),
    };
  });
  // A deal is in scope when it has a session from the scope start (agenda first, HubSpot date otherwise),
  // when it is already in the Hub, or when a beta trainer is planned on it.
  const inScope = row => row.events.some(event => event.date >= scopeStart) || (row.date && row.date >= scopeStart)
    || linkedFolder.has(`hs-deal-${row.dealId}`) || (row.suggestedTrainerId !== null && betaTrainers.has(Number(row.suggestedTrainerId)));
  const scoped = rows.filter(inScope);
  return {
    since, scopeStart, outOfScope: rows.length - scoped.length, deals: scoped,
    folders: folders.map(item => ({ id: item.id, name: item.name })).sort((a, b) => a.name.localeCompare(b.name, 'fr')),
    trainers: profiles.map(profile => ({ id: profile.trainer_id, name: profile.display_name })).sort((a, b) => a.name.localeCompare(b.name, 'fr')),
    foldersWithoutDeal: folders.filter(item => !new Set(scoped.map(row => row.suggestedFolderId)).has(item.id)).map(item => item.name).sort((a, b) => a.localeCompare(b, 'fr')),
  };
}

const idPattern = /^[A-Za-z0-9_-]{10,}$/;

/** Apply one validated row. Each step is reported; a failing source does not undo the others. */
async function applyLink({ body, caller, db, hubspotToken, accessToken, fetchImpl = fetch }) {
  const dealId = String(body?.dealId || '');
  if (!/^\d+$/.test(dealId)) throw Object.assign(new Error('Invalid deal'), { code: 'invalid-record' });
  const folderId = body.folderId === null || body.folderId === undefined ? null : String(body.folderId);
  if (folderId !== null && !idPattern.test(folderId)) throw Object.assign(new Error('Invalid folder'), { code: 'invalid-record' });
  const eventIds = Array.isArray(body.eventIds) ? body.eventIds.map(String) : [];
  if (eventIds.length > 30 || !eventIds.every(id => /^[A-Za-z0-9_]+$/.test(id))) throw Object.assign(new Error('Invalid events'), { code: 'invalid-record' });
  const trainerId = body.trainerId === null || body.trainerId === undefined ? null : Number(body.trainerId);
  if (trainerId !== null && !Number.isSafeInteger(trainerId)) throw Object.assign(new Error('Invalid trainer'), { code: 'invalid-record' });
  const guestEmails = Array.isArray(body.guestEmails) ? body.guestEmails.map(email => String(email).trim().toLowerCase()) : [];
  if (guestEmails.length > 10 || !guestEmails.every(email => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && !email.endsWith(internalDomain))) throw Object.assign(new Error('Invalid guests'), { code: 'invalid-record' });

  const confirmed = { confirmed_by: caller.userId, confirmed_at: new Date().toISOString() };
  if (trainerId !== null) {
    const label = String(body.trainerLabel || '').trim();
    if (label) await db.upsert('hub_trainer_aliases', [{ kind: 'hubspot_name', value: normalizeLabel(label), trainer_id: trainerId, ...confirmed }], 'kind,value');
    // A guest becomes the trainer's address only when the referential gives the trainer none:
    // otherwise an unknown guest is someone else (co-trainer, replacement) and must stay unknown.
    const known = guestEmails.length ? await db.select('hub_trainer_aliases', `select=value&kind=eq.email&trainer_id=eq.${trainerId}`) : [];
    if (guestEmails.length && !known.length && !body.multipleTrainers) await db.upsert('hub_trainer_aliases', guestEmails.map(email => ({ kind: 'email', value: email, trainer_id: trainerId, ...confirmed })), 'kind,value');
  }
  const result = { dealId, steps: {} };
  result.steps.hubspot = await importDeals({ dealIds: [dealId], db, token: hubspotToken, fetchImpl });
  const formationId = `hs-deal-${dealId}`;
  await db.update('hub_formations', `id=eq.${formationId}`, { drive_folder_id: folderId });
  if (folderId) {
    try { result.steps.drive = await importFormationDocuments({ formationId, db, accessToken, fetchImpl }); }
    catch (error) { result.steps.drive = { error: error.code || 'unavailable' }; }
  } else result.steps.drive = { skipped: 'Aucun dossier Drive rattaché' };
  if (eventIds.length) {
    try { result.steps.calendar = await importFormationSessions({ formationId, eventIds, requestedBy: caller.userId, db, accessToken, fetchImpl }); }
    catch (error) { result.steps.calendar = { error: error.code || 'unavailable' }; }
  } else result.steps.calendar = { skipped: 'Aucun événement retenu' };
  return result;
}

module.exports = { proposeLinks, applyLink, nameScore, words };
