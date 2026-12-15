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

module.exports = { describeForms, flattenFields, typeformGet, forms };
