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

describe('Typeform evaluations', () => {
  const { mapResponse, matchEvaluation, anonymous } = require('../../server/import/typeform.cjs');
  const { nameScore } = require('../../server/import/linking.cjs');
  const fin = { id: 'dK3VkCJ5', usage: 'fin-de-formation' };
  const nps = { id: 'dC321Zc5', usage: 'nps' };

  it('keeps scores, client and anonymous comments, never name or email', () => {
    const row = mapResponse({ response_id: 'abc123', submitted_at: '2026-12-08T17:10:00Z', hidden: { client: 'xxxxx' }, answers: [
      { field: { ref: 'c7c2d12e-2de4-45b4-8cd2-8f9e27bbfa8d' }, text: 'Prénom Fictif' },
      { field: { ref: 'd9248de5-e3da-40d4-9735-be5d74865f56' }, email: 'participant@fictif.test' },
      { field: { ref: 'f2401e63-420d-4715-b4f0-7801e117e507' }, text: 'ACME Conseil' },
      { field: { ref: 'q_note' }, number: 5 },
      { field: { ref: 'q_appris' }, text: 'Écrire à moi@fictif.test ou au 06 12 34 56 78' },
    ] }, fin, 'now');
    expect(row).toMatchObject({ id: 'tf-dK3VkCJ5-abc123', kind: 'fin-de-formation', client_label: 'ACME Conseil', rating5: 5, recommendation: null });
    expect(row.comments).toEqual({ learned: 'Écrire à [e-mail masqué] ou au [téléphone masqué]' });
    expect(JSON.stringify(row)).not.toMatch(/Prénom Fictif|participant@fictif/);
    const npsRow = mapResponse({ response_id: 'n1', submitted_at: '2026-12-08T17:10:00Z', answers: [
      { field: { ref: 'a393ac42-f188-486d-8d21-043822d7e637' }, text: 'Nom' },
      { field: { ref: '104c0fe5-5ba9-457b-95f2-373660865bc8' }, email: 'x@y.test' },
      { field: { ref: '3fcc8b8b-7b0b-436f-9950-11c36d6f8a7b' }, text: 'ACME' },
      { field: { ref: '544ac769-ee11-44d0-9c48-792bbba6ee14' }, number: 9 },
    ] }, nps, 'now');
    expect(npsRow).toMatchObject({ client_label: 'ACME', recommendation: 9 });
    expect(JSON.stringify(npsRow)).not.toMatch(/x@y\.test|"Nom"/);
    expect(anonymous('')).toBeNull();
  });

  it('ties an answer to the one session of that client on the day or the 3 days before', () => {
    const clients = [{ id: 'c1', name: 'ACME Conseil' }, { id: 'c2', name: 'Autre' }];
    const sessions = new Map([['c1', [{ id: 10, date: '2026-12-08', status: 'Planifiée' }, { id: 11, date: '2027-01-05', status: 'Planifiée' }]]]);
    const base = { client_label: 'Acme', submitted_at: '2026-12-09T08:00:00Z', client_id: null, session_id: null, match: 'unknown-client' };
    expect(matchEvaluation(base, clients, sessions, nameScore)).toMatchObject({ client_id: 'c1', session_id: 10, match: 'auto' });
    expect(matchEvaluation({ ...base, submitted_at: '2026-12-20T08:00:00Z' }, clients, sessions, nameScore)).toMatchObject({ client_id: 'c1', session_id: null, match: 'unmatched' });
    const twoSameDay = new Map([['c1', [{ id: 10, date: '2026-12-08', status: 'Planifiée' }, { id: 12, date: '2026-12-08', status: 'Planifiée' }]]]);
    expect(matchEvaluation(base, clients, twoSameDay, nameScore)).toMatchObject({ match: 'ambiguous', session_id: null });
    expect(matchEvaluation({ ...base, client_label: 'Inconnu SA' }, clients, sessions, nameScore)).toMatchObject({ match: 'unknown-client' });
  });
});
