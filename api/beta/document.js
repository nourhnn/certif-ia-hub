const { resolveCaller } = require('../../server/beta-session.cjs');
const { googleAccessToken } = require('../../server/google-auth.cjs');

/**
 * Authorized download of one Drive document: GET /api/beta/document?id=drive-<fileId>.
 * The row is read with the caller's token, so RLS decides: an AMO reads every document, a trainer
 * only a document shared with them on an active assignment. A guessed or forwarded link therefore
 * returns 404. The file is streamed once, never cached, never kept on the server.
 */
const exportFormats = new Map([
  ['application/vnd.google-apps.document', ['application/pdf', '.pdf']],
  ['application/vnd.google-apps.presentation', ['application/pdf', '.pdf']],
  ['application/vnd.google-apps.spreadsheet', ['application/pdf', '.pdf']],
]);
const maxBytes = 4 * 1024 * 1024;

function safeFilename(title, extension) {
  const base = String(title || 'document').normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9 ._-]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120) || 'document';
  return extension && !base.toLowerCase().endsWith(extension) ? base + extension : base;
}

module.exports = async function handler(request, response) {
  response.setHeader('Cache-Control', 'private, no-store');
  response.setHeader('Vary', 'Authorization');
  if (request.method !== 'GET') { response.setHeader('Allow', 'GET'); return response.status(405).json({ error: 'Méthode non autorisée.' }); }
  const id = String(request.query?.id || '');
  if (!/^drive-[A-Za-z0-9_-]{10,}$/.test(id)) return response.status(404).json({ error: 'Document introuvable.' });
  const caller = await resolveCaller(request);
  if (!caller.ok) return response.status(caller.status).json({ error: caller.error });
  try {
    const rows = await caller.read(`/rest/v1/hub_documents?select=id,title,mime_type,drive_file_id&id=eq.${id}`);
    if (!rows.ok) return response.status(503).json({ error: 'Document indisponible.' });
    const [document] = await rows.json();
    // Same answer whether the document does not exist or is not shared with the caller.
    if (!document) return response.status(404).json({ error: 'Document introuvable.' });
    const token = await googleAccessToken(request);
    const exported = exportFormats.get(document.mime_type);
    const url = exported
      ? `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(document.drive_file_id)}/export?mimeType=${encodeURIComponent(exported[0])}`
      : `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(document.drive_file_id)}?alt=media&supportsAllDrives=true`;
    const file = await fetch(url, { headers: { Authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(15000) });
    if (file.status === 403 || file.status === 404) return response.status(404).json({ error: 'Document introuvable dans Drive.' });
    if (!file.ok) return response.status(502).json({ error: 'Drive indisponible.' });
    const declared = Number(file.headers.get('content-length'));
    if (Number.isFinite(declared) && declared > maxBytes) return response.status(413).json({ error: 'Document trop volumineux pour la bêta. Ouvrez-le dans Drive.' });
    const body = Buffer.from(await file.arrayBuffer());
    if (body.length > maxBytes) return response.status(413).json({ error: 'Document trop volumineux pour la bêta. Ouvrez-le dans Drive.' });
    const contentType = exported ? exported[0] : document.mime_type;
    const filename = safeFilename(document.title, exported ? exported[1] : '');
    response.setHeader('Content-Type', contentType);
    // HTML and other active content are downloaded, never rendered on the Hub origin.
    response.setHeader('Content-Disposition', `attachment; filename="${filename}"; filename*=UTF-8''${encodeURIComponent(filename)}`);
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    return response.status(200).send(body);
  } catch {
    return response.status(503).json({ error: 'Document indisponible.' });
  }
};

module.exports.safeFilename = safeFilename;
