'use strict';
/**
 * HubSpot notes of one client, read live for an AMO and never stored by the Hub.
 * Notes come from the company and from the deals of that client; HTML is reduced to plain text.
 */
const maxNotes = 50;

function plainText(html) {
  const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
  return String(html || '')
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<br\s*\/?>|<\/(p|div|li|h[1-6])>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<[^>]+>/g, '')
    .replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (match, code) => {
      if (code[0] === '#') { const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : Number(code.slice(1)); return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ''; }
      return entities[code.toLowerCase()] ?? match;
    })
    .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

async function readClientNotes({ clientId, dealIds, token, fetchImpl = fetch }) {
  if (!token) throw Object.assign(new Error('HubSpot not configured'), { code: 'not-configured' });
  const call = async (path, init) => {
    const response = await fetchImpl('https://api.hubapi.com' + path, { ...init, headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(10000) });
    if (response.status === 401 || response.status === 403) throw Object.assign(new Error('HubSpot refused'), { code: 'unauthorized' });
    if (response.status === 429) throw Object.assign(new Error('HubSpot rate limit'), { code: 'rate-limited' });
    if (response.status === 404) return null;
    if (!response.ok) throw Object.assign(new Error('HubSpot ' + response.status), { code: 'unavailable' });
    return response.json();
  };
  const owners = [];
  const company = /^hs-company-(\d+)$/.exec(clientId);
  if (company) owners.push(['companies', company[1]]);
  for (const dealId of dealIds) if (/^\d+$/.test(String(dealId))) owners.push(['deals', String(dealId)]);
  const ids = new Set();
  for (const [type, id] of owners) {
    const body = await call(`/crm/v4/objects/${type}/${id}/associations/notes?limit=100`);
    for (const item of body?.results || []) if (/^\d+$/.test(String(item.toObjectId))) ids.add(String(item.toObjectId));
  }
  if (!ids.size) return [];
  const batch = await call('/crm/v3/objects/notes/batch/read', {
    method: 'POST',
    body: JSON.stringify({ properties: ['hs_note_body', 'hs_timestamp', 'hubspot_owner_id'], inputs: [...ids].slice(0, 100).map(id => ({ id })) }),
  });
  return (batch?.results || [])
    .map(note => ({ id: String(note.id), at: note.properties?.hs_timestamp ?? note.createdAt ?? null, text: plainText(note.properties?.hs_note_body).slice(0, 4000) }))
    .filter(note => note.text)
    .sort((a, b) => String(b.at).localeCompare(String(a.at)))
    .slice(0, maxNotes);
}

module.exports = { readClientNotes, plainText };
