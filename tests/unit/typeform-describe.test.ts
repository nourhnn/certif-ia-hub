import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);
const { describeForms, flattenFields } = require('../../server/import/typeform.cjs');

describe('Typeform form description', () => {
  it('flattens groups and keeps refs, scales and choices, never answers', () => {
    expect(flattenFields([
      { id: 'a', ref: 'nps', type: 'opinion_scale', title: 'Recommanderiez-vous {{field:x}} ?', properties: { steps: 11, start_at_one: false } },
      { id: 'g', type: 'group', properties: { fields: [{ id: 'b', ref: null, type: 'multiple_choice', title: 'Formateur', properties: { choices: [{ label: 'Alpha' }] } }] } },
    ])).toEqual([
      { id: 'a', ref: 'nps', type: 'opinion_scale', title: 'Recommanderiez-vous … ?', scale: { steps: 11, startAtOne: false }, choices: null },
      { id: 'b', ref: null, type: 'multiple_choice', title: 'Formateur', scale: null, choices: ['Alpha'] },
    ]);
  });

  it('falls back to the EU API and reports only counts of responses', async () => {
    const calls: string[] = [];
    const fetchImpl = async (url: string) => {
      calls.push(url);
      if (url.startsWith('https://api.typeform.com')) return { ok: false, status: 403, json: async () => ({}) };
      if (url.includes('/responses')) return { ok: true, status: 200, json: async () => ({ total_items: 42, items: [{ answers: [{ text: 'secret' }] }] }) };
      return { ok: true, status: 200, json: async () => ({ title: 'NPS', hidden: ['session'], fields: [] }) };
    };
    const result = await describeForms({ token: 't', fetchImpl });
    expect(result.forms[0]).toMatchObject({ id: 'dC321Zc5', usage: 'nps', hidden: ['session'], completedResponses: 42 });
    expect(JSON.stringify(result)).not.toContain('secret');
    expect(calls.some(url => url.startsWith('https://api.eu.typeform.com'))).toBe(true);
  });

  it('says clearly when the token is missing', async () => {
    await expect(describeForms({ token: undefined })).rejects.toMatchObject({ code: 'not-configured' });
  });
});
