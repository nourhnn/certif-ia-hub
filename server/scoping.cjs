'use strict';
/**
 * Scoping call commands, AMO only. A call held outside the Hub (by phone, from HubSpot…) is recorded
 * with its real date: never in the future, never invented. Reopening removes the record.
 */
function fail(httpStatus, message) { return Object.assign(new Error(message), { httpStatus }); }

function parisToday(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

async function runScoping(action, body, caller, { db, now = () => new Date() }) {
  if (caller.role !== 'amo') throw fail(403, 'Réservé aux AMO.');
  const formationId = String(body?.formationId || '');
  if (!/^hs-deal-\d+$/.test(formationId)) throw fail(422, 'Formation invalide.');
  const [formation] = await db.select('hub_formations', `select=id&id=eq.${formationId}`);
  if (!formation) throw fail(404, 'Formation inconnue.');
  if (action === 'mark-done') {
    const doneOn = String(body?.doneOn || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(doneOn) || Number.isNaN(Date.parse(doneOn + 'T12:00:00Z'))) throw fail(422, 'Date du call invalide.');
    if (doneOn > parisToday(now())) throw fail(422, 'Un call ne peut pas être marqué réalisé à une date future.');
    if (doneOn < '2024-01-01') throw fail(422, 'Date du call invalide.');
    await db.upsert('hub_scoping_calls', [{ formation_id: formationId, status: 'done', done_on: doneOn, outside_hub: true, recorded_by: caller.userId, recorded_at: now().toISOString() }], 'formation_id');
    return { status: 'done', doneOn };
  }
  if (action === 'reopen') {
    await db.remove('hub_scoping_calls', `formation_id=eq.${formationId}`);
    return { status: 'reopened' };
  }
  throw fail(422, 'Action inconnue.');
}

module.exports = { runScoping, parisToday };
