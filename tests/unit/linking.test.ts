import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);
const { nameScore, proposeLinks, applyLink } = require('../../server/import/linking.cjs');

describe('client name matching', () => {
  it('matches the distinctive words and ignores generic ones', () => {
    expect(nameScore('CEC Marc BEPMALE & Associés', 'Bepmale')).toBe(1);
    expect(nameScore('EXAE CONSEIL', 'Exae')).toBe(1);
    expect(nameScore('Cabinet ECSR', 'Cabinet Ecsr')).toBe(1);
    expect(nameScore('Quantum', 'Quantum Experts')).toBe(1);
    expect(nameScore('Cabinet Clermont', 'Cabinet Blouet')).toBe(0);
    expect(nameScore('Cabinet', 'Cabinet Blouet')).toBe(0);
  });
});

const response = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
function fakeFetch(url: string) {
  if (url.includes('/deals/search')) return response({ results: [
    { id: '1', properties: { dealname: 'EXAE CONSEIL', date_de_formation: '2026-11-24', nom_du_formateur_2: 'Stan Fictif' } },
    { id: '2', properties: { dealname: 'Cabinet Inconnu', date_de_formation: '2026-12-01' } },
  ] });
  if (url.includes('/associations/deals/companies')) return response({ results: [{ from: { id: '1' }, to: [{ toObjectId: 11 }] }] });
  if (url.includes('/companies/batch/read')) return response({ results: [{ id: '11', properties: { name: 'EXAE CONSEIL' } }] });
  if (url.includes('drive/v3/files')) return response({ files: [{ id: 'folder-exae-0001', name: 'Exae' }, { id: 'folder-other-01', name: 'Autre Client' }, { id: 'folder-2026-001', name: '2026' }] });
  if (url.includes('calendar/v3')) return response({ accessRole: 'reader', items: [
    { id: 'e1', status: 'confirmed', summary: 'EXAE', start: { dateTime: '2026-12-08T09:30:00+01:00' }, attendees: [{ email: 'contact@certif-ia.fr', organizer: true }, { email: 'trainer@example.test' }] },
    { id: 'e2', status: 'confirmed', summary: 'Point interne', start: { dateTime: '2026-12-08T09:30:00+01:00' } },
  ] });
  throw new Error('unexpected ' + url);
}
const db = (tables: Record<string, unknown[]>) => ({
  select: async (table: string) => tables[table] ?? [],
  upsert: async () => undefined, update: async () => undefined, insert: async () => [{}],
});

describe('link proposals', () => {
  it('proposes folder, events and trainer, writes nothing and lists folders without a deal', async () => {
    const result = await proposeLinks({ db: db({ hub_trainer_profiles: [{ trainer_id: 2, display_name: 'Stan Fictif', preferred_name: 'Stan' }], hub_trainer_aliases: [], hub_formations: [] }),
      hubspotToken: 't', accessToken: 'g', fetchImpl: async (url: string) => fakeFetch(url), now: () => new Date('2026-12-15T10:00:00Z') });
    const [exae, unknown] = result.deals;
    expect(exae).toMatchObject({ dealId: '1', companyName: 'EXAE CONSEIL', suggestedFolderId: 'folder-exae-0001', suggestedTrainerId: 2 });
    expect(exae.events.map((event: { id: string }) => event.id)).toEqual(['e1']);
    expect(exae.events[0].guests).toEqual([{ email: 'trainer@example.test', trainerId: null }]);
    expect(unknown).toMatchObject({ dealId: '2', suggestedFolderId: null, events: [] });
    expect(result.foldersWithoutDeal).toEqual(['Autre Client']);
  });

  it('refuses an invalid validated row before touching any source', async () => {
    const calls: string[] = [];
    await expect(applyLink({ body: { dealId: '1', folderId: '../x', eventIds: [] }, caller: { userId: 'u' }, db: db({}), hubspotToken: 't', accessToken: 'g', fetchImpl: async (url: string) => { calls.push(url); return response({}); } })).rejects.toMatchObject({ code: 'invalid-record' });
    await expect(applyLink({ body: { dealId: '1', folderId: null, eventIds: [], trainerId: 2, guestEmails: ['someone@certif-ia.fr'] }, caller: { userId: 'u' }, db: db({}), hubspotToken: 't', accessToken: 'g', fetchImpl: async (url: string) => { calls.push(url); return response({}); } })).rejects.toMatchObject({ code: 'invalid-record' });
    expect(calls).toHaveLength(0);
  });
});
