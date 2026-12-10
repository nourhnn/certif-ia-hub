'use strict';
/**
 * Deliverable commands for the real-data beta. Every command re-checks the caller's role and, for a
 * trainer, ownership and an active assignment, using server reads (secret key) — never browser input.
 * Files go straight from the browser to the private bucket with a one-time signed upload URL; the
 * server then confirms the object exists before recording the version.
 */
const { randomUUID } = require('node:crypto');

const bucket = 'certif-ia-hub-beta';
const maxBytes = 12 * 1024 * 1024;
const allowedTypes = new Set([
  'application/pdf', 'image/png', 'image/jpeg',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
]);
const activeAssignment = ['Confirmée', 'Réalisée', 'À revalider'];
const kinds = new Set(['CADRAGE', 'PROGRAMME', 'SUPPORT', 'BILANS', 'AUTRE']);

function fail(status, message) { return Object.assign(new Error(message), { httpStatus: status }); }
const deliverableId = value => typeof value === 'string' && /^D-[0-9a-f-]{36}$/.test(value);

function storage(env = process.env, fetchImpl = fetch) {
  const origin = new URL(env.HUB_SUPABASE_URL);
  const headers = { apikey: env.HUB_SUPABASE_SECRET_KEY, Authorization: 'Bearer ' + env.HUB_SUPABASE_SECRET_KEY };
  const call = (path, init = {}) => fetchImpl(new URL('/storage/v1/' + path, origin), { ...init, headers: { ...headers, ...(init.headers || {}) }, signal: AbortSignal.timeout(10000) });
  return {
    async signUpload(path) {
      const response = await call(`object/upload/sign/${bucket}/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      if (!response.ok) throw fail(503, 'Envoi indisponible.');
      const body = await response.json();
      return new URL('/storage/v1' + body.url, origin).href;
    },
    async size(path) {
      const response = await call(`object/authenticated/${bucket}/${path}`, { method: 'HEAD' });
      if (response.status === 404 || response.status === 400) return null;
      if (!response.ok) throw fail(503, 'Stockage indisponible.');
      return Number(response.headers.get('content-length'));
    },
    async signDownload(path, filename) {
      const response = await call(`object/sign/${bucket}/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ expiresIn: 60 }) });
      if (!response.ok) throw fail(503, 'Téléchargement indisponible.');
      const body = await response.json();
      const url = new URL('/storage/v1' + body.signedURL, origin);
      url.searchParams.set('download', filename);
      return url.href;
    },
  };
}

async function loadDeliverable(db, id) {
  if (!deliverableId(id)) throw fail(404, 'Livrable introuvable.');
  const [deliverable] = await db.select('hub_deliverables', `select=id,formation_id,session_id,trainer_id,kind,title,status&id=eq.${id}`);
  if (!deliverable) throw fail(404, 'Livrable introuvable.');
  return deliverable;
}
async function assertTrainerOwns(db, caller, deliverable) {
  if (caller.role === 'amo') return;
  if (caller.role !== 'formateur' || deliverable.trainer_id !== caller.trainerId) throw fail(404, 'Livrable introuvable.');
  const rows = await db.select('hub_assignments', `select=id&session_id=eq.${deliverable.session_id}&trainer_id=eq.${caller.trainerId}&status=in.(${activeAssignment.map(encodeURIComponent).join(',')})`);
  if (!rows.length) throw fail(404, 'Livrable introuvable.');
}
function cleanText(value, max) { return typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : null; }

async function run(action, body, caller, { db, store = storage() }) {
  switch (action) {
    case 'share-document': {
      if (caller.role !== 'amo') throw fail(403, 'Réservé aux AMO.');
      if (!/^drive-[A-Za-z0-9_-]{10,}$/.test(String(body.documentId)) || typeof body.visible !== 'boolean') throw fail(422, 'Requête invalide.');
      await db.update('hub_documents', `id=eq.${body.documentId}`, { trainer_visible: body.visible });
      return { shared: body.visible };
    }
    case 'require': {
      if (caller.role !== 'amo') throw fail(403, 'Réservé aux AMO.');
      if (!Number.isSafeInteger(body.sessionId) || !Number.isSafeInteger(body.trainerId) || !kinds.has(body.kind)) throw fail(422, 'Requête invalide.');
      if (body.dueDate !== undefined && body.dueDate !== null && !/^\d{4}-\d{2}-\d{2}$/.test(String(body.dueDate))) throw fail(422, 'Échéance invalide.');
      const assignments = await db.select('hub_assignments', `select=id&session_id=eq.${body.sessionId}&trainer_id=eq.${body.trainerId}&status=in.(${activeAssignment.map(encodeURIComponent).join(',')})`);
      if (!assignments.length) throw fail(409, 'Aucune affectation active pour ce formateur sur cette session.');
      const [session] = await db.select('hub_sessions', `select=formation_id&id=eq.${body.sessionId}`);
      const id = 'D-' + randomUUID();
      await db.insert('hub_deliverables', { id, formation_id: session.formation_id, session_id: body.sessionId, trainer_id: body.trainerId, kind: body.kind, title: cleanText(body.title, 200) ?? body.kind, due_date: body.dueDate ?? null, created_by: caller.userId });
      return { deliverableId: id };
    }
    case 'request-upload': {
      const deliverable = await loadDeliverable(db, body.deliverableId);
      await assertTrainerOwns(db, caller, deliverable);
      if (['Validé', 'Annulé', 'En vérification'].includes(deliverable.status)) throw fail(409, 'Ce livrable n’accepte pas de nouvelle version pour le moment.');
      if (!allowedTypes.has(body.mimeType)) throw fail(422, 'Format non autorisé (PDF, image, Word, PowerPoint ou Excel).');
      if (!Number.isSafeInteger(body.size) || body.size <= 0 || body.size > maxBytes) throw fail(422, 'Fichier vide ou supérieur à 12 Mo.');
      const path = `deliverables/${deliverable.id}/${randomUUID()}`;
      return { path, uploadUrl: await store.signUpload(path) };
    }
    case 'confirm-upload': {
      const deliverable = await loadDeliverable(db, body.deliverableId);
      await assertTrainerOwns(db, caller, deliverable);
      if (['Validé', 'Annulé', 'En vérification'].includes(deliverable.status)) throw fail(409, 'Ce livrable n’accepte pas de nouvelle version pour le moment.');
      if (typeof body.path !== 'string' || !body.path.startsWith(`deliverables/${deliverable.id}/`) || !/^deliverables\/D-[0-9a-f-]{36}\/[0-9a-f-]{36}$/.test(body.path)) throw fail(422, 'Requête invalide.');
      const filename = cleanText(body.filename, 180);
      if (!filename || !allowedTypes.has(body.mimeType)) throw fail(422, 'Requête invalide.');
      const size = await store.size(body.path);
      if (!size) throw fail(409, 'Le fichier n’a pas été reçu. Réessayez l’envoi.');
      if (size > maxBytes) throw fail(422, 'Fichier supérieur à 12 Mo.');
      const versions = await db.select('hub_deliverable_versions', `select=number&deliverable_id=eq.${deliverable.id}&order=number.desc&limit=1`);
      const number = (versions[0]?.number ?? 0) + 1;
      await db.insert('hub_deliverable_versions', { deliverable_id: deliverable.id, number, filename, mime_type: body.mimeType, size_bytes: size, storage_path: body.path, note: cleanText(body.note, 2000), submitted_by: caller.userId });
      await db.update('hub_deliverables', `id=eq.${deliverable.id}`, { status: 'En vérification' });
      return { number, status: 'En vérification' };
    }
    case 'decide': {
      if (caller.role !== 'amo') throw fail(403, 'Réservé aux AMO.');
      const deliverable = await loadDeliverable(db, body.deliverableId);
      if (!['Validé', 'Refusé'].includes(body.decision)) throw fail(422, 'Décision invalide.');
      const comment = cleanText(body.comment, 2000);
      if (body.decision === 'Refusé' && !comment) throw fail(422, 'Indiquez le motif du refus.');
      const [latest] = await db.select('hub_deliverable_versions', `select=id,status&deliverable_id=eq.${deliverable.id}&order=number.desc&limit=1`);
      if (!latest || latest.status !== 'En vérification') throw fail(409, 'Aucune version à vérifier.');
      await db.update('hub_deliverable_versions', `id=eq.${latest.id}`, { status: body.decision, decided_by: caller.userId, decided_at: new Date().toISOString(), decision_comment: comment });
      await db.update('hub_deliverables', `id=eq.${deliverable.id}`, { status: body.decision });
      return { status: body.decision };
    }
    case 'reopen': {
      if (caller.role !== 'amo') throw fail(403, 'Réservé aux AMO.');
      const deliverable = await loadDeliverable(db, body.deliverableId);
      if (deliverable.status !== 'Validé') throw fail(409, 'Seul un livrable validé peut être rouvert.');
      await db.update('hub_deliverables', `id=eq.${deliverable.id}`, { status: 'Refusé' });
      return { status: 'Refusé' };
    }
    default:
      throw fail(422, 'Action inconnue.');
  }
}

module.exports = { run, storage, allowedTypes, maxBytes };
