const { resolveCaller, prepareResponse, messages } = require('../../server/beta-session.cjs');

const sources = ['hubspot', 'notion', 'drive', 'google-calendar', 'typeform'];
const activities = new Set(['Actif', 'En pause', 'Inactif']);

/**
 * Real-data snapshot for the signed-in account. Every read uses the caller's token, so the
 * database policies decide what is returned: an AMO reads the directory, a trainer reads
 * only their own profile. Sources not yet connected are reported as pending, never filled.
 */
module.exports = async function handler(request, response) {
  if (!prepareResponse(request, response)) return;
  const caller = await resolveCaller(request);
  if (!caller.ok) return response.status(caller.status).json({ error: caller.error });
  try {
    const profiles = await caller.read('/rest/v1/hub_trainer_profiles?select=trainer_id,display_name,preferred_name,activity,city,skills,models,source_observed_at&order=display_name.asc');
    if (!profiles.ok) return response.status(503).json({ error: messages.unavailable });
    const rows = await profiles.json();
    if (!Array.isArray(rows)) return response.status(503).json({ error: messages.unavailable });
    const trainers = rows.filter(row => Number.isSafeInteger(row?.trainer_id) && typeof row.display_name === 'string' && activities.has(row.activity)).map(row => ({
      id: row.trainer_id,
      name: row.display_name,
      preferredName: typeof row.preferred_name === 'string' ? row.preferred_name : null,
      city: typeof row.city === 'string' && row.city.trim() ? row.city : null,
      activity: row.activity,
      skills: Array.isArray(row.skills) ? row.skills.filter(value => typeof value === 'string') : [],
      models: Array.isArray(row.models) ? row.models.filter(value => typeof value === 'string') : [],
    }));
    const observed = rows.map(row => Date.parse(row?.source_observed_at)).filter(Number.isFinite);
    const status = Object.fromEntries(sources.map(source => [source, { state: 'pending', lastSuccessAt: null }]));
    if (observed.length) status.notion = { state: 'ok', lastSuccessAt: new Date(Math.max(...observed)).toISOString() };
    return response.status(200).json({
      version: 1,
      generatedAt: new Date().toISOString(),
      sources: status,
      trainers,
      clients: [],
      formations: [],
      sessions: [],
      assignments: [],
      proposals: [],
      deliverables: [],
      availability: [],
    });
  } catch {
    return response.status(503).json({ error: messages.unavailable });
  }
};
