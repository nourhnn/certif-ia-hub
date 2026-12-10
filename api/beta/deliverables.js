const { resolveCaller, prepareResponse } = require('../../server/beta-session.cjs');
const { adminClient } = require('../../server/import/supabase-admin.cjs');
const { run, storage } = require('../../server/deliverables.cjs');

/**
 * POST /api/beta/deliverables { action, ... } — deliverable commands (see server/deliverables.cjs).
 * GET  /api/beta/deliverables?version=<uuid> — 60-second signed download URL for one version, after
 * reading the version with the caller's token (RLS: AMO, or the owning trainer on an active assignment).
 */
module.exports = async function handler(request, response) {
  response.setHeader('Cache-Control', 'private, no-store');
  response.setHeader('Vary', 'Authorization');
  if (!['GET', 'POST'].includes(request.method)) { response.setHeader('Allow', 'GET, POST'); return response.status(405).json({ error: 'Méthode non autorisée.' }); }
  const caller = await resolveCaller(request);
  if (!caller.ok) return response.status(caller.status).json({ error: caller.error });
  try {
    if (request.method === 'GET') {
      const version = String(request.query?.version || '');
      if (!/^[0-9a-f-]{36}$/.test(version)) return response.status(404).json({ error: 'Version introuvable.' });
      const rows = await caller.read(`/rest/v1/hub_deliverable_versions?select=filename,storage_path&id=eq.${version}`);
      if (!rows.ok) return response.status(503).json({ error: 'Téléchargement indisponible.' });
      const [row] = await rows.json();
      if (!row) return response.status(404).json({ error: 'Version introuvable.' });
      return response.status(200).json({ url: await storage().signDownload(row.storage_path, row.filename), expiresIn: 60 });
    }
    const body = typeof request.body === 'object' && request.body ? request.body : {};
    return response.status(200).json(await run(body.action, body, caller, { db: adminClient() }));
  } catch (error) {
    const status = Number.isInteger(error?.httpStatus) ? error.httpStatus : 503;
    return response.status(status).json({ error: status === 503 ? 'Service indisponible.' : error.message });
  }
};
