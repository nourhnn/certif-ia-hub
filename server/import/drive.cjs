'use strict';
/**
 * Drive → Hub document metadata for one formation, from the client folder an AMO attached to it.
 * Read-only on Drive. Content is never copied; downloads go through a later authorized route.
 * New documents are AMO-only (trainer_visible defaults to false and is never overwritten here).
 */
const folderKinds = new Map([['audit', 'AUDIT'], ['cadrage', 'CADRAGE'], ['programme', 'PROGRAMME'], ['support', 'SUPPORT'], ['supports', 'SUPPORT'], ['bilans', 'BILANS'], ['bilan', 'BILANS']]);
const folderMime = 'application/vnd.google-apps.folder';

function normalize(value) { return String(value || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase(); }

/**
 * Title wins over folder for the cadrage support stored in the Audit folder.
 * A pre-filled template sent by the AMO to the trainer is a resource, never the deliverable itself.
 */
function documentKind(title, folderName) {
  const t = normalize(title);
  if (/\bpre-?rempli|\bmodele\b|\btemplate\b/.test(t)) return 'AUTRE';
  if (/\bcadrage\b/.test(t)) return 'CADRAGE';
  if (/\bbilan/.test(t)) return 'BILANS';
  if (/\bprogramme\b/.test(t)) return 'PROGRAMME';
  if (/\baudit\b/.test(t)) return 'AUDIT';
  return folderKinds.get(normalize(folderName)) ?? 'AUTRE';
}

function driveLister(accessToken, fetchImpl = fetch) {
  return async function list(folderId) {
    const items = [];
    let pageToken = '';
    do {
      const query = new URLSearchParams({
        q: `'${folderId}' in parents and trashed = false`,
        fields: 'nextPageToken,files(id,name,mimeType,modifiedTime)',
        pageSize: '200', supportsAllDrives: 'true', includeItemsFromAllDrives: 'true',
      });
      if (pageToken) query.set('pageToken', pageToken);
      const response = await fetchImpl('https://www.googleapis.com/drive/v3/files?' + query, { headers: { Authorization: 'Bearer ' + accessToken }, signal: AbortSignal.timeout(10000) });
      if (response.status === 403 || response.status === 404) throw Object.assign(new Error('Drive folder not shared'), { code: 'forbidden' });
      if (response.status === 429) throw Object.assign(new Error('Drive rate limit'), { code: 'rate-limited' });
      if (!response.ok) throw Object.assign(new Error('Drive ' + response.status), { code: 'unavailable' });
      const body = await response.json();
      items.push(...(body.files || []));
      pageToken = body.nextPageToken || '';
    } while (pageToken);
    return items;
  };
}

async function importFormationDocuments({ formationId, db, accessToken, fetchImpl = fetch, now = () => new Date().toISOString() }) {
  if (!/^hs-deal-\d+$/.test(String(formationId))) throw Object.assign(new Error('Invalid formation'), { code: 'invalid-record' });
  const [formation] = await db.select('hub_formations', `select=id,drive_folder_id&id=eq.${formationId}`);
  if (!formation) throw Object.assign(new Error('Unknown formation'), { code: 'invalid-record' });
  if (!formation.drive_folder_id) throw Object.assign(new Error('No Drive folder attached'), { code: 'not-linked' });
  const list = driveLister(accessToken, fetchImpl);
  const observedAt = now();
  const rows = [];
  // A sub-folder the AMO dedicated to one session gives its documents that session.
  const sessions = await db.select('hub_sessions', `select=id&formation_id=eq.${formation.id}`);
  const sessionFolders = sessions.length ? await db.select('hub_session_folders', `select=session_id,folder_id&session_id=in.(${sessions.map(row => row.id).join(',')})`) : [];
  const sessionOf = new Map(sessionFolders.map(row => [row.folder_id, row.session_id]));
  const walk = async (folderId, folderName, depth, sessionId) => {
    for (const item of await list(folderId)) {
      if (item.mimeType === folderMime) { if (depth < 3) await walk(item.id, item.name, depth + 1, sessionOf.get(item.id) ?? sessionId); continue; }
      if (!/^[A-Za-z0-9_-]+$/.test(item.id)) continue;
      rows.push({
        id: `drive-${item.id}`, formation_id: formation.id, session_id: sessionId ?? null, kind: documentKind(item.name, folderName), title: item.name,
        mime_type: item.mimeType, drive_file_id: item.id, modified_at: item.modifiedTime ?? null, source_observed_at: observedAt,
      });
    }
  };
  await walk(formation.drive_folder_id, '', 0, null);
  await db.upsert('hub_documents', rows);
  return { documents: rows.length, byKind: rows.reduce((acc, row) => ({ ...acc, [row.kind]: (acc[row.kind] || 0) + 1 }), {}) };
}

module.exports = { importFormationDocuments, documentKind };
