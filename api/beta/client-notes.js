const { resolveCaller, prepareResponse } = require('../../server/beta-session.cjs');
const { adminClient } = require('../../server/import/supabase-admin.cjs');
const { readClientNotes } = require('../../server/hubspot-notes.cjs');

/** GET ?clientId=hs-company-… — HubSpot notes of one client, AMO only, read live and not stored. */
module.exports = async function handler(request, response) {
  if (!prepareResponse(request, response)) return;
  const caller = await resolveCaller(request);
  if (!caller.ok) return response.status(caller.status).json({ error: caller.error });
  if (caller.role !== 'amo') return response.status(403).json({ error: 'Réservé aux AMO.' });
  const clientId = String(new URL(request.url, 'https://hub.invalid').searchParams.get('clientId') || '');
  if (!/^hs-(company|deal)-\d+$/.test(clientId)) return response.status(422).json({ error: 'Client invalide.' });
  try {
    const db = adminClient();
    const [client] = await db.select('hub_clients', `select=id&id=eq.${clientId}`);
    if (!client) return response.status(404).json({ error: 'Client inconnu.' });
    const formations = await db.select('hub_formations', `select=hubspot_deal_id&client_id=eq.${clientId}`);
    const notes = await readClientNotes({ clientId, dealIds: formations.map(row => row.hubspot_deal_id), token: process.env.HUB_HUBSPOT_TOKEN });
    return response.status(200).json({ notes });
  } catch (error) {
    if (error?.code === 'unauthorized') return response.status(502).json({ error: 'HubSpot refuse la lecture des notes : la clé de service n’a pas l’autorisation nécessaire.', code: 'missing-scope' });
    return response.status(503).json({ error: 'Notes HubSpot indisponibles.' });
  }
};
