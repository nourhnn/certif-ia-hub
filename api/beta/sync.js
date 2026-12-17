const { resolveCaller, prepareResponse } = require('../../server/beta-session.cjs');
const { googleAccessToken } = require('../../server/google-auth.cjs');
const { adminClient, journal } = require('../../server/import/supabase-admin.cjs');
const { importDeals, normalizeLabel } = require('../../server/import/hubspot.cjs');
const { importFormationDocuments } = require('../../server/import/drive.cjs');
const { importTrainerProfiles } = require('../../server/import/notion.cjs');
const { importFormationSessions } = require('../../server/import/calendar.cjs');
const { proposeLinks, applyLink } = require('../../server/import/linking.cjs');
const { describeForms, importEvaluations } = require('../../server/import/typeform.cjs');

/**
 * AMO-triggered imports and AMO-validated links. Every run is journaled. Responses carry counts and
 * unresolved items only, never source content.
 *   { action: 'import-hubspot', dealIds: [...] }
 *   { action: 'import-drive', formationId }
 *   { action: 'import-notion' }
 *   { action: 'import-calendar', formationId, eventIds? }
 *   { action: 'link-trainer-alias', kind: 'hubspot_name' | 'email', value, trainerId }
 *   { action: 'link-drive-folder', formationId, folderId }
 *   { action: 'link-session-folder', sessionId, folderId }
 *   { action: 'import-typeform' }  — evaluations: scores and anonymous comments, matched by client + date
 *   { action: 'link-evaluation', evaluationId, sessionId }
 *   { action: 'describe-typeform' }  — read-only: questions and hidden fields of the evaluation forms
 *   { action: 'propose-links', since? }  — read-only proposals for the AMO to validate
 *   { action: 'apply-link', dealId, folderId|null, eventIds, trainerId|null, trainerLabel, guestEmails }
 */
module.exports = async function handler(request, response) {
  if (!prepareResponse(request, response, 'POST')) return;
  const caller = await resolveCaller(request);
  if (!caller.ok) return response.status(caller.status).json({ error: caller.error });
  if (caller.role !== 'amo') return response.status(403).json({ error: 'Réservé aux AMO.' });
  const body = typeof request.body === 'object' && request.body ? request.body : {};
  let db;
  try { db = adminClient(); } catch { return response.status(503).json({ error: 'Import indisponible.' }); }
  try {
    switch (body.action) {
      case 'import-hubspot':
        return response.status(200).json(await journal(db, 'hubspot', { dealIds: body.dealIds }, caller.userId,
          () => importDeals({ dealIds: body.dealIds, db, token: process.env.HUB_HUBSPOT_TOKEN })));
      case 'import-drive':
        return response.status(200).json(await journal(db, 'drive', { formationId: body.formationId }, caller.userId,
          async () => importFormationDocuments({ formationId: body.formationId, db, accessToken: await googleAccessToken(request) })));
      case 'import-calendar':
        return response.status(200).json(await journal(db, 'google-calendar', { formationId: body.formationId }, caller.userId,
          async () => importFormationSessions({ formationId: body.formationId, eventIds: body.eventIds, requestedBy: caller.userId, db, accessToken: await googleAccessToken(request) })));
      case 'import-notion':
        return response.status(200).json(await journal(db, 'notion', { dataSource: 'Formateurs du Hub' }, caller.userId,
          () => importTrainerProfiles({ db, token: process.env.HUB_BETA_NOTION_TOKEN, requestedBy: caller.userId })));
      case 'link-trainer-alias': {
        if (!['hubspot_name', 'email'].includes(body.kind) || typeof body.value !== 'string' || !Number.isSafeInteger(body.trainerId)) return response.status(422).json({ error: 'Lien invalide.' });
        const value = body.kind === 'email' ? body.value.trim().toLowerCase() : normalizeLabel(body.value);
        if (!value || value.length > 200) return response.status(422).json({ error: 'Lien invalide.' });
        await db.upsert('hub_trainer_aliases', [{ kind: body.kind, value, trainer_id: body.trainerId, confirmed_by: caller.userId, confirmed_at: new Date().toISOString() }], 'kind,value');
        return response.status(200).json({ linked: true });
      }
      case 'link-drive-folder': {
        if (!/^hs-deal-\d+$/.test(String(body.formationId)) || !/^[A-Za-z0-9_-]{10,}$/.test(String(body.folderId))) return response.status(422).json({ error: 'Lien invalide.' });
        await db.update('hub_formations', `id=eq.${body.formationId}`, { drive_folder_id: body.folderId });
        return response.status(200).json({ linked: true });
      }
      case 'link-session-folder': {
        if (!Number.isSafeInteger(body.sessionId) || !/^[A-Za-z0-9_-]{10,}$/.test(String(body.folderId))) return response.status(422).json({ error: 'Lien invalide.' });
        const [session] = await db.select('hub_sessions', `select=id&id=eq.${body.sessionId}`);
        if (!session) return response.status(404).json({ error: 'Session inconnue.' });
        await db.upsert('hub_session_folders', [{ session_id: body.sessionId, folder_id: body.folderId, confirmed_by: caller.userId, confirmed_at: new Date().toISOString() }], 'session_id');
        return response.status(200).json({ linked: true });
      }
      case 'import-typeform':
        return response.status(200).json(await journal(db, 'typeform', {}, caller.userId, () => importEvaluations({ db, token: process.env.HUB_TYPEFORM_TOKEN })));
      case 'link-evaluation': {
        if (!/^tf-[A-Za-z0-9]+-[A-Za-z0-9]+$/.test(String(body.evaluationId)) || !Number.isSafeInteger(body.sessionId)) return response.status(422).json({ error: 'Lien invalide.' });
        const [session] = await db.select('hub_sessions', `select=id,formation_id&id=eq.${body.sessionId}`);
        if (!session) return response.status(404).json({ error: 'Session inconnue.' });
        const [formation] = await db.select('hub_formations', `select=client_id&id=eq.${encodeURIComponent(session.formation_id)}`);
        await db.update('hub_evaluations', `id=eq.${encodeURIComponent(body.evaluationId)}`, { session_id: session.id, client_id: formation?.client_id ?? null, match: 'amo' });
        return response.status(200).json({ linked: true });
      }
      case 'describe-typeform':
        return response.status(200).json(await describeForms({ token: process.env.HUB_TYPEFORM_TOKEN }));
      case 'propose-links':
        return response.status(200).json(await proposeLinks({ db, since: body.since ?? '2026-11-01', hubspotToken: process.env.HUB_HUBSPOT_TOKEN, accessToken: await googleAccessToken(request) }));
      case 'apply-link':
        return response.status(200).json(await journal(db, 'hubspot', { linking: true, dealId: String(body.dealId ?? '') }, caller.userId,
          async () => applyLink({ body, caller, db, hubspotToken: process.env.HUB_HUBSPOT_TOKEN, accessToken: await googleAccessToken(request) })));
      default:
        return response.status(422).json({ error: 'Action inconnue.' });
    }
  } catch (error) {
    return response.status(error?.code === 'invalid-record' ? 422 : 503).json({ error: 'Import indisponible.', code: error?.code ?? null, source: error?.source ?? null, detail: error?.detail ?? null });
  }
};
