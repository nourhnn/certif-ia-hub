'use strict';
/**
 * Shared server-side guard for the real-data beta routes.
 * Verifies the Supabase session, then reads the active membership with the caller's own token
 * so that row level security applies to every query made on the caller's behalf.
 */
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function fail(status, error) { return { ok: false, status, error }; }
const messages = {
  unavailable: 'Le service d’accès bêta est indisponible.',
  unauthorized: 'Une session valide est requise.',
  forbidden: 'Aucun accès bêta actif pour ce compte.',
};

async function resolveCaller(request, env = process.env, fetchImpl = fetch) {
  const authorization = request.headers.authorization;
  if (typeof authorization !== 'string' || !/^Bearer [\w.-]+$/i.test(authorization)) return fail(401, messages.unauthorized);
  const { HUB_SUPABASE_URL, HUB_SUPABASE_PUBLISHABLE_KEY } = env;
  if (!HUB_SUPABASE_URL || !HUB_SUPABASE_PUBLISHABLE_KEY) return fail(503, messages.unavailable);
  let origin;
  try { origin = new URL(HUB_SUPABASE_URL); } catch { return fail(503, messages.unavailable); }
  if (origin.protocol !== 'https:' || origin.username || origin.password) return fail(503, messages.unavailable);
  const read = path => fetchImpl(new URL(path, origin), {
    headers: { authorization, apikey: HUB_SUPABASE_PUBLISHABLE_KEY },
    redirect: 'error',
    signal: AbortSignal.timeout(5000),
  });
  try {
    const identity = await read('/auth/v1/user');
    if (identity.status === 401 || identity.status === 403) return fail(401, messages.unauthorized);
    if (!identity.ok) return fail(503, messages.unavailable);
    const user = await identity.json();
    if (typeof user?.id !== 'string' || !uuid.test(user.id)) return fail(503, messages.unavailable);
    if (user.is_anonymous === true) return fail(403, messages.forbidden);
    const membership = await read('/rest/v1/hub_memberships?select=role,trainer_id&active=eq.true&user_id=eq.' + user.id);
    if (!membership.ok) return fail(503, messages.unavailable);
    const rows = await membership.json();
    if (!Array.isArray(rows) || rows.length > 1) return fail(503, messages.unavailable);
    if (!rows.length) return fail(403, messages.forbidden);
    const row = rows[0];
    if (row?.role === 'amo' && row.trainer_id === null) return { ok: true, userId: user.id, role: 'amo', trainerId: null, read };
    if (row?.role === 'formateur' && Number.isSafeInteger(row.trainer_id) && row.trainer_id > 0) {
      return { ok: true, userId: user.id, role: 'formateur', trainerId: row.trainer_id, read };
    }
    return fail(503, messages.unavailable);
  } catch {
    return fail(503, messages.unavailable);
  }
}

function prepareResponse(request, response, method = 'GET') {
  response.setHeader('Cache-Control', 'private, no-store');
  response.setHeader('Vary', 'Authorization');
  if (request.method !== method) {
    response.setHeader('Allow', method);
    response.status(405).json({ error: 'Méthode non autorisée.' });
    return false;
  }
  return true;
}

module.exports = { resolveCaller, prepareResponse, messages };
