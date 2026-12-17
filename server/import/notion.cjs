'use strict';
/**
 * Notion "Formateurs du Hub" → hub_trainer_profiles. Replayable: rows are keyed by the stable
 * `ID source`; an existing profile is updated, never recreated. A profile whose Notion page changed
 * for the same ID is reported as a conflict and left untouched. Pages missing from Notion are
 * reported, never deleted.
 * Since 15 Dec 2026 (Nour's request), the import also reads the trainer details: the professional
 * profile (page section « Profil professionnel », readable by the trainer) and the staffing data
 * (coordinates, rate, Q1 status, historical figures as written; AMO only). Other notes stay in Notion.
 */
const dataSourceId = '430c6d0e-b96e-81fc-bb06-000b34de2e96';
const activities = new Set(['Actif', 'En pause', 'Inactif']);
const uuid = /^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i;

function plain(rich) { return Array.isArray(rich) ? rich.map(part => part?.plain_text ?? '').join('').trim() : ''; }
function names(multi) { return Array.isArray(multi) ? multi.map(option => String(option?.name ?? '').trim()).filter(Boolean) : []; }
function dashed(id) { const hex = String(id).replace(/-/g, '').toLowerCase(); return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`; }

/** Pure mapping of one Notion page. Returns { row } or { invalid: reason }. */
function mapNotionPage(page, observedAt) {
  if (!page || page.object !== 'page' || page.archived || page.in_trash) return { skipped: true };
  const p = page.properties || {};
  const trainerId = p['ID source']?.number;
  if (!Number.isSafeInteger(trainerId) || trainerId <= 0) return { invalid: 'ID source manquant ou invalide' };
  if (!uuid.test(String(page.id))) return { invalid: 'Identifiant de page invalide' };
  const displayName = plain(p.Formateur?.title);
  if (!displayName) return { invalid: 'Nom manquant', trainerId };
  const activity = p['Activité']?.select?.name;
  if (!activities.has(activity)) return { invalid: 'Activité manquante', trainerId };
  return {
    row: {
      trainer_id: trainerId,
      notion_page_id: dashed(page.id),
      display_name: displayName,
      preferred_name: plain(p['Prénom usuel']?.rich_text) || null,
      activity,
      city: plain(p.Ville?.rich_text) || null,
      skills: names(p.Expertises?.multi_select),
      models: names((p['LLM maîtrisés'] ?? p.LLM)?.multi_select),
      source_observed_at: observedAt,
    },
  };
}

function text(value, max = 4000) { const cleaned = String(value ?? '').trim(); return cleaned ? cleaned.slice(0, max) : null; }
function httpsUrl(value) { const raw = text(value, 500); return raw && /^https:\/\//i.test(raw) ? raw : null; }
function numberOrNull(value) { return typeof value === 'number' && Number.isFinite(value) ? value : null; }

/** Staffing data from the page properties. AMO only. Figures are kept as written in Notion. */
function mapInternal(page, trainerId, observedAt) {
  const p = page.properties || {};
  return {
    trainer_id: trainerId,
    status_q1: p['Statut Q1 2027']?.select?.name ?? null,
    email: text(p.Email?.email, 320)?.toLowerCase() ?? null,
    phone: text(p['Téléphone']?.phone_number, 40),
    daily_rate_ttc: numberOrNull(p['TJM TTC']?.number),
    provenance: text(plain(p.Provenance?.rich_text), 200),
    staffing_notes: text(plain(p['Repères staffing']?.rich_text)),
    decision_q1: text(plain(p['Décision Q1']?.rich_text)),
    to_confirm: text(plain(p['À confirmer']?.rich_text)),
    historic_rank: text(plain(p['Classement Q4 source']?.rich_text), 100),
    historic_missions: Number.isSafeInteger(p['Missions source']?.number) ? p['Missions source'].number : null,
    historic_note: numberOrNull(p['Note source']?.number),
    source_observed_at: observedAt,
  };
}

const profileLabels = { parcours: 'career', 'formation et certifications': 'education', expertises: 'expertise', 'projets et references': 'achievements' };
function normalizeLabel(value) { return String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(); }

/** « Profil professionnel » bullets: « Parcours · … », « Formation et certifications · … », … */
function mapProfessional(page, blocks, trainerId, observedAt) {
  const row = { trainer_id: trainerId, career: null, education: null, expertise: null, achievements: null,
    linkedin: httpsUrl(page.properties?.LinkedIn?.url), verticals: names(page.properties?.['Verticales Q1']?.multi_select), source_observed_at: observedAt };
  let inSection = false;
  for (const block of blocks) {
    if (/^heading_[123]$/.test(block.type)) { inSection = /^profil professionnel/i.test(plain(block[block.type]?.rich_text)); continue; }
    if (!inSection || block.type !== 'bulleted_list_item') continue;
    const line = plain(block.bulleted_list_item?.rich_text);
    const match = /^([^·:]+)[·:]\s*(.+)$/s.exec(line);
    const field = match && profileLabels[normalizeLabel(match[1])];
    if (field && !row[field]) row[field] = text(match[2]);
  }
  return row;
}

async function readBlocks(token, pageId, fetchImpl) {
  const blocks = [];
  let cursor;
  for (let guard = 0; guard < 10; guard++) {
    const query = new URLSearchParams({ page_size: '100' });
    if (cursor) query.set('start_cursor', cursor);
    const response = await fetchImpl(`https://api.notion.com/v1/blocks/${pageId}/children?` + query, {
      headers: { Authorization: 'Bearer ' + token, 'Notion-Version': '2026-03-11' }, signal: AbortSignal.timeout(10000),
    });
    if (response.status === 401 || response.status === 403 || response.status === 404) throw Object.assign(new Error('Notion refused'), { code: 'unauthorized' });
    if (response.status === 429) throw Object.assign(new Error('Notion rate limit'), { code: 'rate-limited' });
    if (!response.ok) throw Object.assign(new Error('Notion ' + response.status), { code: 'unavailable' });
    const body = await response.json();
    blocks.push(...(body.results || []));
    if (!body.has_more || !body.next_cursor) return blocks;
    cursor = body.next_cursor;
  }
  return blocks;
}

async function readAllPages(token, fetchImpl) {
  const pages = [];
  let cursor;
  for (let guard = 0; guard < 50; guard++) {
    const response = await fetchImpl(`https://api.notion.com/v1/data_sources/${dataSourceId}/query`, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Notion-Version': '2026-03-11', 'Content-Type': 'application/json' },
      body: JSON.stringify(cursor ? { page_size: 100, start_cursor: cursor } : { page_size: 100 }),
      signal: AbortSignal.timeout(10000),
    });
    if (response.status === 401 || response.status === 403 || response.status === 404) throw Object.assign(new Error('Notion refused'), { code: 'unauthorized' });
    if (response.status === 429) throw Object.assign(new Error('Notion rate limit'), { code: 'rate-limited' });
    if (!response.ok) throw Object.assign(new Error('Notion ' + response.status), { code: 'unavailable' });
    const body = await response.json();
    pages.push(...(body.results || []));
    if (!body.has_more) return pages;
    if (!body.next_cursor || body.next_cursor === cursor) throw Object.assign(new Error('Notion pagination loop'), { code: 'unavailable' });
    cursor = body.next_cursor;
  }
  throw Object.assign(new Error('Notion pagination too long'), { code: 'unavailable' });
}

async function importTrainerProfiles({ db, token, requestedBy, fetchImpl = fetch, now = () => new Date().toISOString() }) {
  if (!token) throw Object.assign(new Error('Notion not configured'), { code: 'not-configured' });
  const observedAt = now();
  const pages = await readAllPages(token, fetchImpl);
  const existing = new Map((await db.select('hub_trainer_profiles', 'select=trainer_id,notion_page_id')).map(row => [row.trainer_id, row.notion_page_id]));
  const rows = [], invalid = [], conflicts = [], seen = new Set();
  for (const page of pages) {
    const mapped = mapNotionPage(page, observedAt);
    if (mapped.skipped) continue;
    if (mapped.invalid) { invalid.push({ trainerId: mapped.trainerId ?? null, reason: mapped.invalid }); continue; }
    const { row } = mapped;
    if (seen.has(row.trainer_id)) { conflicts.push({ trainerId: row.trainer_id, reason: 'ID source en double dans Notion' }); continue; }
    seen.add(row.trainer_id);
    const known = existing.get(row.trainer_id);
    if (known && known !== row.notion_page_id) { conflicts.push({ trainerId: row.trainer_id, reason: 'Page Notion différente pour cet ID' }); continue; }
    rows.push(row);
  }
  await db.upsert('hub_trainer_profiles', rows, 'trainer_id');
  // Details, three pages at a time to stay under the Notion rate limit.
  const pageOf = new Map(pages.map(page => [dashed(page.id), page]));
  const professional = [], internal = [], profileErrors = [];
  for (let index = 0; index < rows.length; index += 3) {
    await Promise.all(rows.slice(index, index + 3).map(async row => {
      const page = pageOf.get(row.notion_page_id);
      internal.push(mapInternal(page, row.trainer_id, observedAt));
      try { professional.push(mapProfessional(page, await readBlocks(token, row.notion_page_id, fetchImpl), row.trainer_id, observedAt)); }
      catch (error) { if (error.code === 'unauthorized') throw error; profileErrors.push(row.trainer_id); professional.push(mapProfessional(page, [], row.trainer_id, observedAt)); }
    }));
  }
  await db.upsert('hub_trainer_professional', professional, 'trainer_id');
  await db.upsert('hub_trainer_internal', internal, 'trainer_id');
  // The referential email lets the agenda recognise the trainer invited to a session.
  const aliases = await db.select('hub_trainer_aliases', 'select=value,trainer_id&kind=eq.email');
  const taken = new Map(aliases.map(alias => [alias.value, alias.trainer_id]));
  const emailAliases = internal.filter(row => row.email && !row.email.endsWith('@certif-ia.fr') && !taken.has(row.email))
    .map(row => ({ kind: 'email', value: row.email, trainer_id: row.trainer_id, confirmed_by: requestedBy ?? null, confirmed_at: observedAt }));
  if (emailAliases.length && requestedBy) await db.upsert('hub_trainer_aliases', emailAliases, 'kind,value');
  const absentFromSource = [...existing.keys()].filter(id => !seen.has(id)).sort((a, b) => a - b);
  return { read: pages.length, upserted: rows.length, created: rows.filter(row => !existing.has(row.trainer_id)).length, invalid, conflicts, absentFromSource,
    professionalProfiles: professional.filter(row => row.career || row.education || row.expertise || row.achievements).length, profileErrors,
    emailAliasesCreated: requestedBy ? emailAliases.length : 0, emailConflicts: internal.filter(row => row.email && taken.has(row.email) && taken.get(row.email) !== row.trainer_id).map(row => row.trainer_id) };
}

module.exports = { importTrainerProfiles, mapNotionPage, mapInternal, mapProfessional };
