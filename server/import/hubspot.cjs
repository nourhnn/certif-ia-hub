'use strict';
/**
 * HubSpot → Hub projection for clients and formations (one deal = one formation, one trainer max
 * for the beta). Session dates are NOT taken from HubSpot: the Certif-ia calendar is the source.
 * Read-only on HubSpot. The planned trainer is resolved only through AMO-validated aliases.
 */
const dealProperties = ['dealname', 'nom_de_la_formation_2', 'nom_du_formateur_2', 'lieu_de_la_formation', 'heure_de_formation', 'nombre_de_personne__session', 'nombre_de_sessions_vendues'];

function text(value) { return typeof value === 'string' && value.trim() ? value.trim() : null; }
function count(value) { const n = Number(value); return value !== null && value !== undefined && value !== '' && Number.isInteger(n) && n >= 0 ? n : null; }
function normalizeLabel(value) { return value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase(); }

function hubspotReader(token, fetchImpl = fetch) {
  if (!token) throw Object.assign(new Error('HubSpot not configured'), { code: 'not-configured' });
  return async function get(path) {
    const response = await fetchImpl('https://api.hubapi.com' + path, { headers: { Authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(10000) });
    if (response.status === 404) return null;
    if (response.status === 429) throw Object.assign(new Error('HubSpot rate limit'), { code: 'rate-limited' });
    if (response.status === 401 || response.status === 403) throw Object.assign(new Error('HubSpot refused'), { code: 'unauthorized' });
    if (!response.ok) throw Object.assign(new Error('HubSpot ' + response.status), { code: 'unavailable' });
    return response.json();
  };
}

/** Pure mapping, unit-tested: never invents a value, keeps the HubSpot spelling of the trainer. */
function mapDeal(deal, company, aliases, observedAt) {
  if (!deal || !/^\d+$/.test(String(deal.id))) throw Object.assign(new Error('Invalid deal'), { code: 'invalid-record' });
  const p = deal.properties || {};
  const companyId = company && /^\d+$/.test(String(company.id)) ? String(company.id) : null;
  const clientName = text(company?.properties?.name) ?? text(p.dealname);
  if (!clientName) throw Object.assign(new Error('Deal without client name'), { code: 'invalid-record' });
  const clientId = companyId ? `hs-company-${companyId}` : `hs-deal-${deal.id}`;
  const label = text(p.nom_du_formateur_2);
  const plannedTrainerId = label ? aliases.get(normalizeLabel(label)) ?? null : null;
  return {
    client: { id: clientId, name: clientName, hubspot_company_id: companyId, source_observed_at: observedAt },
    formation: {
      id: `hs-deal-${deal.id}`,
      client_id: clientId,
      hubspot_deal_id: String(deal.id),
      title: text(p.nom_de_la_formation_2) ?? text(p.dealname) ?? 'Formation sans intitulé',
      location: text(p.lieu_de_la_formation),
      hours: text(p.heure_de_formation),
      participants: count(p.nombre_de_personne__session),
      sessions_sold: count(p.nombre_de_sessions_vendues),
      planned_trainer_label: label,
      planned_trainer_id: plannedTrainerId,
      source_observed_at: observedAt,
    },
    unresolvedTrainer: label && plannedTrainerId === null ? label : null,
  };
}

async function importDeals({ dealIds, db, token, fetchImpl = fetch, now = () => new Date().toISOString() }) {
  if (!Array.isArray(dealIds) || !dealIds.length || dealIds.length > 50 || dealIds.some(id => !/^\d+$/.test(String(id)))) {
    throw Object.assign(new Error('Invalid deal scope'), { code: 'invalid-record' });
  }
  const get = hubspotReader(token, fetchImpl);
  const aliasRows = await db.select('hub_trainer_aliases', 'select=value,trainer_id&kind=eq.hubspot_name');
  const aliases = new Map(aliasRows.map(row => [row.value, row.trainer_id]));
  const observedAt = now();
  const clients = new Map(), formations = [], unresolved = [], missing = [], contacts = new Map();
  for (const dealId of dealIds) {
    const deal = await get(`/crm/v3/objects/deals/${dealId}?properties=${dealProperties.join(',')}&associations=companies,contacts`);
    if (!deal) { missing.push(String(dealId)); continue; }
    const companyId = deal.associations?.companies?.results?.[0]?.id;
    const company = companyId ? await get(`/crm/v3/objects/companies/${companyId}?properties=name&associations=contacts`) : null;
    const mapped = mapDeal(deal, company, aliases, observedAt);
    const dealContactIds = new Set((deal.associations?.contacts?.results || []).map(item => String(item.id)));
    const contactIds = new Set([...dealContactIds, ...(company?.associations?.contacts?.results || []).map(item => String(item.id))]);
    for (const contactId of [...contactIds].slice(0, 25)) {
      if (!/^\d+$/.test(contactId)) continue;
      const contact = await get(`/crm/v3/objects/contacts/${contactId}?properties=firstname,lastname,email,phone,mobilephone,jobtitle`);
      const row = mapContact(contact, mapped.client.id, dealContactIds, observedAt);
      if (row) contacts.set(row.id, { ...row, deal_contact: row.deal_contact || contacts.get(row.id)?.deal_contact === true });
    }
    clients.set(mapped.client.id, mapped.client);
    formations.push(mapped.formation);
    if (mapped.unresolvedTrainer) unresolved.push({ dealId: String(dealId), label: mapped.unresolvedTrainer });
  }
  await db.upsert('hub_clients', [...clients.values()]);
  await db.upsert('hub_formations', formations);
  await db.upsert('hub_client_contacts', [...contacts.values()]);
  return { clients: clients.size, formations: formations.length, contacts: contacts.size, missingDeals: missing, unresolvedTrainers: unresolved };
}

/** Contact → interlocutor row. Only identity, role and professional coordinates; nothing else is read. */
function mapContact(contact, clientId, dealContactIds, observedAt) {
  if (!contact || !/^\d+$/.test(String(contact.id))) return null;
  const p = contact.properties || {};
  const fullName = [text(p.firstname), text(p.lastname)].filter(Boolean).join(' ') || text(p.email);
  if (!fullName) return null;
  return {
    id: `hs-contact-${contact.id}`, client_id: clientId, full_name: fullName, job_title: text(p.jobtitle),
    email: text(p.email)?.toLowerCase() ?? null, phone: text(p.phone) ?? text(p.mobilephone),
    deal_contact: dealContactIds.has(String(contact.id)), source_observed_at: observedAt,
  };
}

module.exports = { importDeals, mapDeal, mapContact, normalizeLabel };
