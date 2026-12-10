import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { industryLabel } from '../../src/data/real/legacy-dataset';

const require = createRequire(import.meta.url);
const { mapCompanyProfile } = require('../../server/import/hubspot.cjs');
const { plainText, readClientNotes } = require('../../server/hubspot-notes.cjs');

describe('client profile from HubSpot', () => {
  const company = { id: '42', properties: { domain: 'exemple.test', website: 'exemple.test', industry: 'MANAGEMENT_CONSULTING', numberofemployees: '26', founded_year: '2004', city: 'Toulouse', notes_last_updated: '2026-12-10T10:36:45.155Z' } };
  it('keeps both headcounts with their origin and never invents a value', () => {
    const row = mapCompanyProfile(company, { id: '7', properties: { nombre_demploye_dans_lentreprise: '36' } }, 'hs-company-42', 'AMO Fictif', 'now', undefined);
    expect(row).toMatchObject({ employees_company: 26, employees_declared: 36, employees_declared_deal_id: '7', website: 'https://exemple.test/', founded_year: 2004, linkedin: null, hq_address: null, owner_name: 'AMO Fictif' });
    expect(row.hubspot_url).toMatch(/^https:\/\/app\.hubspot\.com\/contacts\/\d+\/record\/0-2\/42$/);
    const later = mapCompanyProfile(company, { id: '8', properties: {} }, 'hs-company-42', null, 'now', row);
    expect(later).toMatchObject({ employees_declared: 36, employees_declared_deal_id: '7' });
  });
  it('labels HubSpot industries in French and keeps unknown codes readable', () => {
    expect(industryLabel('MANAGEMENT_CONSULTING')).toBe('Conseil en management');
    expect(industryLabel('SPACE_MINING')).toBe('Space mining');
    expect(industryLabel(null)).toBe('');
  });
});

describe('HubSpot notes', () => {
  it('reduces note HTML to plain text without markup', () => {
    expect(plainText('<p>Bonjour&nbsp;<strong>Christophe</strong></p><ul><li>point 1</li></ul><script>alert(1)</script>&#233;')).toBe('Bonjour Christophe\n• point 1\né');
  });
  it('reads notes of the company and its deals, newest first', async () => {
    const calls: string[] = [];
    const fetchImpl = async (url: string) => {
      calls.push(url);
      if (url.includes('/associations/notes')) return { ok: true, status: 200, json: async () => ({ results: [{ toObjectId: url.includes('companies') ? 1 : 2 }] }) };
      return { ok: true, status: 200, json: async () => ({ results: [
        { id: '1', properties: { hs_note_body: '<p>Ancienne</p>', hs_timestamp: '2026-10-01T00:00:00Z' } },
        { id: '2', properties: { hs_note_body: '<p>Récente</p>', hs_timestamp: '2026-12-01T00:00:00Z' } },
      ] }) };
    };
    const notes = await readClientNotes({ clientId: 'hs-company-42', dealIds: ['7'], token: 't', fetchImpl });
    expect(notes.map((note: { text: string }) => note.text)).toEqual(['Récente', 'Ancienne']);
    expect(calls.filter(url => url.includes('/associations/notes'))).toHaveLength(2);
  });
  it('reports a missing HubSpot permission instead of an empty list', async () => {
    await expect(readClientNotes({ clientId: 'hs-company-42', dealIds: [], token: 't', fetchImpl: async () => ({ ok: false, status: 403 }) })).rejects.toMatchObject({ code: 'unauthorized' });
  });
});
