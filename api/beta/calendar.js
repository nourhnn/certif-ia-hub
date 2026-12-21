const { resolveCaller } = require('../../server/beta-session.cjs');
const { googleAccessToken } = require('../../server/google-auth.cjs');
const { adminClient } = require('../../server/import/supabase-admin.cjs');
const { connectCalendar, disconnectCalendar, readCalendars, serviceAccountEmail } = require('../../server/calendar-link.cjs');

/**
 * Google Agenda shared as free/busy only.
 *   GET                                   → busy windows (trainer: own; AMO: every connected trainer)
 *   POST { action: 'connect', calendarId } → trainer checks the share and links their calendar
 *   POST { action: 'disconnect' }          → trainer unlinks their calendar
 * Never returns event titles, places, guests or descriptions.
 */
module.exports = async function handler(request, response) {
  response.setHeader('Cache-Control', 'private, no-store');
  response.setHeader('Vary', 'Authorization');
  if (request.method !== 'GET' && request.method !== 'POST') {
    response.setHeader('Allow', 'GET, POST');
    return response.status(405).json({ error: 'Méthode non autorisée.' });
  }
  const caller = await resolveCaller(request);
  if (!caller.ok) return response.status(caller.status).json({ error: caller.error });
  let db;
  try { db = adminClient(); } catch { return response.status(503).json({ error: 'Service indisponible.' }); }
  const token = async () => { try { return await googleAccessToken(request); } catch { return null; } };
  try {
    if (request.method === 'GET') {
      return response.status(200).json({ serviceAccount: serviceAccountEmail, ...(await readCalendars({ caller, db, accessToken: await token() })) });
    }
    const body = typeof request.body === 'object' && request.body ? request.body : {};
    if (body.action === 'connect') {
      const accessToken = await token();
      if (!accessToken) return response.status(503).json({ error: 'La connexion à Google est momentanément indisponible.' });
      return response.status(200).json(await connectCalendar({ caller, body, db, accessToken }));
    }
    if (body.action === 'disconnect') return response.status(200).json(await disconnectCalendar({ caller, db }));
    return response.status(422).json({ error: 'Action inconnue.' });
  } catch (error) {
    const status = Number.isInteger(error?.httpStatus) ? error.httpStatus : 503;
    return response.status(status).json({ error: status === 503 && !error?.httpStatus ? 'Service indisponible.' : error.message, code: error?.code || null });
  }
};
