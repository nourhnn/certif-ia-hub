'use strict';
/**
 * Typeform, read-only. Step 1 (this file): describe the evaluation forms (questions, field refs,
 * hidden fields, response count) so the AMO validates how an answer is tied to a session and a
 * trainer before anything is imported. No answer content leaves Typeform here.
 */
const forms = (process.env.HUB_TYPEFORM_FORMS || 'dC321Zc5:nps,dK3VkCJ5:fin-de-formation')
  .split(',').map(item => item.split(':')).filter(([id]) => /^[A-Za-z0-9]{6,12}$/.test(id)).map(([id, usage]) => ({ id, usage: usage || null }));
// Accounts hosted in the EU answer on the EU API; the other one replies 401/403/404.
const bases = ['https://api.typeform.com', 'https://api.eu.typeform.com'];
const scopeStart = process.env.HUB_SCOPE_START || '2026-12-15';

async function typeformGet(path, token, fetchImpl) {
  let last;
  for (const base of bases) {
    const response = await fetchImpl(base + path, { headers: { Authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(10000) });
    if (response.ok) return response.json();
    last = response.status;
    if (![401, 403, 404].includes(response.status)) break;
  }
  throw Object.assign(new Error('Typeform ' + last), { code: last === 401 || last === 403 ? 'unauthorized' : last === 404 ? 'forbidden' : last === 429 ? 'rate-limited' : 'unavailable', source: 'Typeform', status: last });
}

function flattenFields(fields, out = []) {
  for (const field of fields || []) {
    if (field.type === 'group' || field.type === 'inline_group') flattenFields(field.properties?.fields, out);
    else if (field.type === 'contact_info' && Array.isArray(field.properties?.fields)) {
      // Contact blocks answer field by field: each sub-field (company included) has its own ref.
      out.push({ id: String(field.id), ref: field.ref ? String(field.ref) : null, type: 'contact_info', title: String(field.title || '').slice(0, 200), scale: null, choices: null });
      flattenFields(field.properties.fields.map(sub => ({ ...sub, title: `${field.title || ''} › ${sub.title || sub.type}` })), out);
    }
    else out.push({
      id: String(field.id), ref: field.ref ? String(field.ref) : null, type: String(field.type),
      title: String(field.title || '').replace(/\{\{[^}]*\}\}/g, '…').slice(0, 200),
      scale: field.properties?.steps ? { steps: field.properties.steps, startAtOne: field.properties.start_at_one === true } : null,
      choices: Array.isArray(field.properties?.choices) ? field.properties.choices.slice(0, 12).map(choice => String(choice.label).slice(0, 80)) : null,
    });
  }
  return out;
}

async function describeForms({ token, fetchImpl = fetch }) {
  if (!token) throw Object.assign(new Error('Typeform not configured'), { code: 'not-configured', source: 'Typeform' });
  const described = [];
  for (const form of forms) {
    const definition = await typeformGet(`/forms/${form.id}`, token, fetchImpl);
    const responses = await typeformGet(`/forms/${form.id}/responses?page_size=1&completed=true`, token, fetchImpl);
    described.push({
      id: form.id, usage: form.usage, title: String(definition.title || '').slice(0, 200),
      hidden: Array.isArray(definition.hidden) ? definition.hidden.map(String) : [],
      variables: definition.variables ? Object.keys(definition.variables) : [],
      fields: flattenFields(definition.fields),
      completedResponses: Number.isFinite(responses.total_items) ? responses.total_items : null,
    });
  }
  return { forms: described };
}

// Field references read on the real forms (15 Dec 2026).
const mapping = {
  nps: { recommendation: '544ac769-ee11-44d0-9c48-792bbba6ee14', contact: '01J67AW4BANWX6MY79P1GP2GBB', company: '3fcc8b8b-7b0b-436f-9950-11c36d6f8a7b', comments: { remarks: 'd5bf40cd-3edd-457a-99de-5122ab4cdf13' } },
  'fin-de-formation': { rating5: 'q_note', company: 'f2401e63-420d-4715-b4f0-7801e117e507',
    comments: { learned: 'q_appris', actions: 'q_mettre_en_place', deepen: 'q_approfondir' } },
};

/** Free text kept for the AMO without identity: addresses and phone numbers are masked. */
function anonymous(value) {
  const text = String(value || '').trim();
  if (!text) return null;
  return text.replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '[e-mail masqué]').replace(/(?:\+33\s?|0)[1-9](?:[\s.-]?\d{2}){4}/g, '[téléphone masqué]').slice(0, 2000);
}

function answerOf(item, ref) { return (item.answers || []).find(answer => answer.field?.ref === ref || answer.field?.id === ref); }
function parisDate(iso) { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso)); }
function shift(date, days) { const value = new Date(date + 'T12:00:00Z'); value.setUTCDate(value.getUTCDate() + days); return value.toISOString().slice(0, 10); }

/** Maps one response to an evaluation row, without the participant's name or email. */
function mapResponse(item, form, observedAt) {
  const fields = mapping[form.usage];
  if (!fields || !item.submitted_at || !/^[A-Za-z0-9]+$/.test(String(item.response_id || item.token || ''))) return null;
  const numberAt = ref => { const value = answerOf(item, ref)?.number; return Number.isFinite(value) ? value : null; };
  // NPS: the « Company » sub-field of the contact block answers on its own ref.
  const company = answerOf(item, fields.company)?.text ?? answerOf(item, fields.contact)?.contact_info?.company;
  // Most links still carry the placeholder « xxxxx » in the hidden field: only a real value counts.
  const hidden = String(item.hidden?.client || '').trim();
  const usableHidden = hidden && !/^x+$/i.test(hidden) && !/^\{\{.*\}\}$/.test(hidden) && hidden.toLowerCase() !== 'client' ? hidden : '';
  const label = String(usableHidden || company || '').trim().slice(0, 200) || null;
  const comments = Object.fromEntries(Object.entries(fields.comments).map(([key, ref]) => [key, anonymous(answerOf(item, ref)?.text)]).filter(([, value]) => value));
  return {
    id: `tf-${form.id}-${item.response_id || item.token}`, form_id: form.id, kind: form.usage, submitted_at: new Date(item.submitted_at).toISOString(),
    client_label: label, client_id: null, session_id: null, match: 'unknown-client',
    recommendation: fields.recommendation ? numberAt(fields.recommendation) : null,
    rating5: fields.rating5 ? numberAt(fields.rating5) : null,
    comments, source_observed_at: observedAt,
  };
}

/**
 * Client + date: the client is recognised from its name; the session is the one of that client held
 * on the answer's day or in the 3 days before. Several candidates: ambiguous, left to the AMO.
 */
function matchEvaluation(row, clients, sessionsByClient, nameScore) {
  if (!row.client_label) return row;
  const ranked = clients.map(client => ({ id: client.id, score: nameScore(client.name, row.client_label) })).filter(item => item.score >= 0.6).sort((a, b) => b.score - a.score);
  if (!ranked.length || (ranked[1] && ranked[1].score === ranked[0].score)) return { ...row, match: 'unknown-client' };
  const clientId = ranked[0].id, day = parisDate(row.submitted_at);
  const candidates = (sessionsByClient.get(clientId) || []).filter(session => session.status !== 'Annulée' && session.date <= day && session.date >= shift(day, -3));
  if (candidates.length === 1) return { ...row, client_id: clientId, session_id: candidates[0].id, match: 'auto' };
  return { ...row, client_id: clientId, match: candidates.length ? 'ambiguous' : 'unmatched' };
}

async function importEvaluations({ db, token, fetchImpl = fetch, now = () => new Date() }) {
  if (!token) throw Object.assign(new Error('Typeform not configured'), { code: 'not-configured', source: 'Typeform' });
  const { nameScore } = require('./linking.cjs');
  const observedAt = now().toISOString();
  const rows = [];
  for (const form of forms) {
    let before = '';
    for (let guard = 0; guard < 20; guard++) {
      const page = await typeformGet(`/forms/${form.id}/responses?page_size=1000&completed=true${before ? '&before=' + encodeURIComponent(before) : ''}`, token, fetchImpl);
      const items = page.items || [];
      for (const item of items) { const row = mapResponse(item, form, observedAt); if (row) rows.push(row); }
      if (items.length < 1000) break;
      before = items.at(-1)?.token || '';
      if (!before) break;
    }
  }
  const clients = await db.select('hub_clients', 'select=id,name');
  const formations = await db.select('hub_formations', 'select=id,client_id');
  const sessions = await db.select('hub_sessions', 'select=id,formation_id,date,status');
  const clientOf = new Map(formations.map(row => [row.id, row.client_id]));
  const sessionsByClient = new Map();
  for (const session of sessions) {
    const clientId = clientOf.get(session.formation_id);
    if (!clientId) continue;
    if (!sessionsByClient.has(clientId)) sessionsByClient.set(clientId, []);
    sessionsByClient.get(clientId).push(session);
  }
  // A link chosen by the AMO is never overwritten by the automatic matching.
  const manual = new Map((await db.select('hub_evaluations', 'select=id,session_id,client_id&match=eq.amo')).map(row => [row.id, row]));
  const matched = rows.map(row => manual.has(row.id) ? { ...row, ...manual.get(row.id), match: 'amo' } : matchEvaluation(row, clients, sessionsByClient, nameScore))
    // Q1 2027 scope (Nour, 15 Dec 2026): answers from the scope start, or tied to a formation the Hub keeps.
    .filter(row => row.submitted_at >= scopeStart || row.session_id !== null);
  for (let index = 0; index < matched.length; index += 500) await db.upsert('hub_evaluations', matched.slice(index, index + 500), 'id');
  const count = match => matched.filter(row => row.match === match).length;
  return { read: rows.length, kept: matched.length, auto: count('auto'), amo: count('amo'), ambiguous: count('ambiguous'), unmatched: count('unmatched'), unknownClient: count('unknown-client') };
}

module.exports = { describeForms, flattenFields, typeformGet, forms, mapResponse, matchEvaluation, importEvaluations, anonymous };
