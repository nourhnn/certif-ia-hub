const { resolveCaller, prepareResponse } = require('../../server/beta-session.cjs');
const { googleAccessToken } = require('../../server/google-auth.cjs');

/**
 * AMO-only diagnostic: proves that the Hub itself (its own server identities, not a person's
 * access) can read each approved source. Returns statuses only, never source content.
 */
const pilotDeal = '521686884598';
const clientsFolder = '1GXqUrNXQtxutvRZS4Bh5_bXRT9usUI1n';
const sessionsCalendar = 'contact@certif-ia.fr';

async function probe(run) {
  const started = Date.now();
  try {
    const detail = await run();
    return { state: 'ok', ms: Date.now() - started, ...(detail ? { detail } : {}) };
  } catch (error) {
    return { state: 'error', ms: Date.now() - started, code: error?.code || 'unavailable', status: error?.status ?? null };
  }
}
function httpError(response) { return Object.assign(new Error('HTTP ' + response.status), { code: response.status === 401 ? 'unauthorized' : response.status === 403 || response.status === 404 ? 'forbidden' : 'unavailable', status: response.status }); }

const { typeformGet } = require('../../server/import/typeform.cjs');

module.exports = async function handler(request, response) {
  if (!prepareResponse(request, response)) return;
  const caller = await resolveCaller(request);
  if (!caller.ok) return response.status(caller.status).json({ error: caller.error });
  if (caller.role !== 'amo') return response.status(403).json({ error: 'Réservé aux AMO.' });
  const env = process.env;
  const timeout = () => AbortSignal.timeout(8000);
  let google;
  const googleToken = async () => (google ??= googleAccessToken(request));
  const results = await Promise.all([
    probe(async () => {
      if (!env.HUB_HUBSPOT_TOKEN) throw Object.assign(new Error('missing'), { code: 'not-configured' });
      const res = await fetch(`https://api.hubapi.com/crm/v3/objects/deals/${pilotDeal}?properties=dealname`, { headers: { Authorization: 'Bearer ' + env.HUB_HUBSPOT_TOKEN }, signal: timeout() });
      if (!res.ok) throw httpError(res);
    }),
    probe(async () => {
      const res = await fetch(`https://www.googleapis.com/drive/v3/files/${clientsFolder}?fields=id&supportsAllDrives=true`, { headers: { Authorization: 'Bearer ' + await googleToken() }, signal: timeout() });
      if (!res.ok) throw httpError(res);
    }),
    probe(async () => {
      const now = new Date().toISOString();
      const res = await fetch(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(sessionsCalendar)}/events?maxResults=1&singleEvents=true&timeMin=${encodeURIComponent(now)}&fields=items(id)`, { headers: { Authorization: 'Bearer ' + await googleToken() }, signal: timeout() });
      if (!res.ok) throw httpError(res);
    }),
    probe(async () => {
      if (!env.HUB_SUPABASE_SECRET_KEY || !env.HUB_SUPABASE_URL) throw Object.assign(new Error('missing'), { code: 'not-configured' });
      const res = await fetch(new URL('/rest/v1/hub_trainer_profiles?select=trainer_id&limit=1', env.HUB_SUPABASE_URL), { headers: { apikey: env.HUB_SUPABASE_SECRET_KEY, Authorization: 'Bearer ' + env.HUB_SUPABASE_SECRET_KEY }, signal: timeout() });
      if (!res.ok) throw httpError(res);
    }),
    probe(async () => {
      if (!env.HUB_BETA_NOTION_TOKEN) throw Object.assign(new Error('missing'), { code: 'not-configured' });
      const res = await fetch('https://api.notion.com/v1/data_sources/430c6d0e-b96e-81fc-bb06-000b34de2e96/query', { method: 'POST', headers: { Authorization: 'Bearer ' + env.HUB_BETA_NOTION_TOKEN, 'Notion-Version': '2026-03-11', 'Content-Type': 'application/json' }, body: JSON.stringify({ page_size: 1 }), signal: timeout() });
      if (!res.ok) throw httpError(res);
    }),
    probe(async () => {
      if (!env.HUB_TYPEFORM_TOKEN) throw Object.assign(new Error('missing'), { code: 'not-configured' });
      await typeformGet('/forms/dC321Zc5?fields=id', env.HUB_TYPEFORM_TOKEN, fetch);
    }),
  ]);
  const [hubspot, drive, calendar, supabaseServer, notion, typeform] = results;
  return response.status(200).json({
    checkedAt: new Date().toISOString(),
    sources: { hubspot, drive, 'google-calendar': calendar, notion, typeform, 'supabase-server': supabaseServer },
  });
};
