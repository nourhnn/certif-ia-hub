'use strict';
/**
 * HubSpot → Hub projection for clients and formations (one deal = one formation, one trainer max
 * for the beta). Session dates are NOT taken from HubSpot: the Certif-ia calendar is the source.
 * Read-only on HubSpot. The planned trainer is resolved only through AMO-validated aliases.
 */
const dealProperties = ['nombre_demploye_dans_lentreprise', 'dealname', 'nom_de_la_formation_2', 'nom_du_formateur_2', 'lieu_de_la_formation', 'heure_de_formation', 'nombre_de_personne__session', 'nombre_de_sessions_vendues'];

const companyProperties = ['name', 'domain', 'website', 'linkedin_company_page', 'industry', 'type', 'founded_year', 'description',
  'numberofemployees', 'address', 'zip', 'city', 'state', 'country', 'hubspot_owner_id', 'notes_last_updated', 'notes_last_contacted'];
const portalId = process.env.HUB_HUBSPOT_PORTAL_ID || '27243732';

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
  // Several names may be listed; the beta staffs one trainer per formation: the first one named.
  const firstLabel = label ? label.split(/[;,]/)[0].trim() : null;
  const plannedTrainerId = firstLabel ? aliases.get(normalizeLabel(firstLabel)) ?? null : null;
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
  const clients = new Map(), formations = [], unresolved = [], missing = [], contacts = new Map(), profiles = new Map(), owners = new Map();
  for (const dealId of dealIds) {
    const deal = await get(`/crm/v3/objects/deals/${dealId}?properties=${dealProperties.join(',')}&associations=companies,contacts`);
    if (!deal) { missing.push(String(dealId)); continue; }
    const companyId = deal.associations?.companies?.results?.[0]?.id;
    const company = companyId ? await get(`/crm/v3/objects/companies/${companyId}?properties=${companyProperties.join(',')}&associations=contacts`) : null;
    const mapped = mapDeal(deal, company, aliases, observedAt);
    const ownerName = await readOwnerName(get, company?.properties?.hubspot_owner_id, owners);
    profiles.set(mapped.client.id, mapCompanyProfile(company, deal, mapped.client.id, ownerName, observedAt, profiles.get(mapped.client.id)));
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
  await db.upsert('hub_client_profiles', [...profiles.values()], 'client_id');
  return { profiles: profiles.size, ownersUnreadable: [...owners.values()].includes(undefined), clients: clients.size, formations: formations.length, contacts: contacts.size, missingDeals: missing, unresolvedTrainers: unresolved };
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

/** Owner display name; an owner the key cannot read stays unknown and does not stop the import. */
async function readOwnerName(get, ownerId, cache) {
  if (!ownerId || !/^\d+$/.test(String(ownerId))) return null;
  if (!cache.has(ownerId)) {
    try {
      const owner = await get(`/crm/v3/owners/${ownerId}`);
      cache.set(ownerId, owner ? [text(owner.firstName), text(owner.lastName)].filter(Boolean).join(' ') || text(owner.email) : null);
    } catch (error) {
      if (error.code !== 'unauthorized') throw error;
      cache.set(ownerId, undefined);
    }
  }
  return cache.get(ownerId) ?? null;
}

function integer(value, min, max) { const n = count(value); return n !== null && n >= min && n <= max ? n : null; }
function timestamp(value) { return typeof value === 'string' && Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : null; }
function httpsUrl(value) {
  const raw = text(value);
  if (!raw) return null;
  try { const url = new URL(/^https?:\/\//i.test(raw) ? raw : 'https://' + raw); return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null; } catch { return null; }
}

/**
 * Company profile for the AMO sheet. Company employees and the headcount declared on the deal are
 * kept side by side; when a client has several deals, the most recently imported one wins.
 */
function mapCompanyProfile(company, deal, clientId, ownerName, observedAt, previous) {
  const c = company?.properties || {};
  const declared = count(deal?.properties?.nombre_demploye_dans_lentreprise);
  const companyId = company && /^\d+$/.test(String(company.id)) ? String(company.id) : null;
  return {
    client_id: clientId,
    domain: text(c.domain), website: httpsUrl(c.website), linkedin: httpsUrl(c.linkedin_company_page),
    industry: text(c.industry), company_type: text(c.type), founded_year: integer(c.founded_year, 1600, 2100),
    description: text(c.description)?.slice(0, 5000) ?? null,
    employees_company: count(c.numberofemployees),
    employees_declared: declared ?? previous?.employees_declared ?? null,
    employees_declared_deal_id: declared !== null ? String(deal.id) : previous?.employees_declared_deal_id ?? null,
    hq_address: text(c.address), hq_postal_code: text(c.zip), hq_city: text(c.city), hq_region: text(c.state), hq_country: text(c.country),
    owner_name: ownerName,
    last_activity_at: timestamp(c.notes_last_updated), last_contacted_at: timestamp(c.notes_last_contacted),
    hubspot_url: companyId ? `https://app.hubspot.com/contacts/${portalId}/record/0-2/${companyId}` : `https://app.hubspot.com/contacts/${portalId}/record/0-3/${deal.id}`,
    source_observed_at: observedAt,
  };
}

module.exports = { importDeals, mapDeal, mapContact, mapCompanyProfile, normalizeLabel };
