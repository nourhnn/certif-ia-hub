'use strict';
/**
 * Notion "Formateurs du Hub" → hub_trainer_profiles. Replayable: rows are keyed by the stable
 * `ID source`; an existing profile is updated, never recreated. A profile whose Notion page changed
 * for the same ID is reported as a conflict and left untouched. Pages missing from Notion are
 * reported, never deleted. Historical indicators (missions, note) and links are not read.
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
      models: names(p.LLM?.multi_select),
      source_observed_at: observedAt,
    },
  };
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

async function importTrainerProfiles({ db, token, fetchImpl = fetch, now = () => new Date().toISOString() }) {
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
  const absentFromSource = [...existing.keys()].filter(id => !seen.has(id)).sort((a, b) => a - b);
  return { read: pages.length, upserted: rows.length, created: rows.filter(row => !existing.has(row.trainer_id)).length, invalid, conflicts, absentFromSource };
}

module.exports = { importTrainerProfiles, mapNotionPage };
