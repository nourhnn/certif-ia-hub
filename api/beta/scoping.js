const { resolveCaller, prepareResponse } = require('../../server/beta-session.cjs');
const { adminClient } = require('../../server/import/supabase-admin.cjs');
const { runScoping } = require('../../server/scoping.cjs');

/** POST /api/beta/scoping { action: 'mark-done' | 'reopen', formationId, doneOn? } — AMO only. */
module.exports = async function handler(request, response) {
  if (!prepareResponse(request, response, 'POST')) return;
  const caller = await resolveCaller(request);
  if (!caller.ok) return response.status(caller.status).json({ error: caller.error });
  try {
    const body = typeof request.body === 'object' && request.body ? request.body : {};
    return response.status(200).json(await runScoping(body.action, body, caller, { db: adminClient() }));
  } catch (error) {
    const status = Number.isInteger(error?.httpStatus) ? error.httpStatus : 503;
    return response.status(status).json({ error: status === 503 ? 'Service indisponible.' : error.message });
  }
};
