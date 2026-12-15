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
    { id: '2', properties: { dealname: 'Cabinet Inconnu', date_de_formation: '2026-12-20' } },
    { id: '3', properties: { dealname: 'Ancien Client', date_de_formation: '2026-11-10' } },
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
    // Out of the Q1 scope: past deal, no session from 15 Dec, no beta trainer.
    expect(result.deals.map((deal: { dealId: string }) => deal.dealId)).toEqual(['1', '2']);
    expect(result.outOfScope).toBe(1);
  });

  it('refuses an invalid validated row before touching any source', async () => {
    const calls: string[] = [];
    await expect(applyLink({ body: { dealId: '1', folderId: '../x', eventIds: [] }, caller: { userId: 'u' }, db: db({}), hubspotToken: 't', accessToken: 'g', fetchImpl: async (url: string) => { calls.push(url); return response({}); } })).rejects.toMatchObject({ code: 'invalid-record' });
    await expect(applyLink({ body: { dealId: '1', folderId: null, eventIds: [], trainerId: 2, guestEmails: ['someone@certif-ia.fr'] }, caller: { userId: 'u' }, db: db({}), hubspotToken: 't', accessToken: 'g', fetchImpl: async (url: string) => { calls.push(url); return response({}); } })).rejects.toMatchObject({ code: 'invalid-record' });
    expect(calls).toHaveLength(0);
  });
});

describe('session folders', () => {
  it('gives documents of a session sub-folder that session, others stay formation-level', async () => {
    const { importFormationDocuments } = require('../../server/import/drive.cjs');
    const tree: Record<string, { id: string; name: string; mimeType: string }[]> = {
      'parent-folder-01': [{ id: 'team-a-folder-01', name: 'Équipe A', mimeType: 'application/vnd.google-apps.folder' }, { id: 'common', name: 'Audit commun.pdf', mimeType: 'application/pdf' }],
      'team-a-folder-01': [{ id: 'audit-a-folder', name: 'Audit', mimeType: 'application/vnd.google-apps.folder' }],
      'audit-a-folder': [{ id: 'filea', name: 'Réponses.pdf', mimeType: 'application/pdf' }],
    };
    const upserts: { table: string; rows: Record<string, unknown>[] }[] = [];
    const db = {
      select: async (table: string) => table === 'hub_formations' ? [{ id: 'hs-deal-1', drive_folder_id: 'parent-folder-01' }]
        : table === 'hub_sessions' ? [{ id: 10 }, { id: 11 }]
        : table === 'hub_session_folders' ? [{ session_id: 10, folder_id: 'team-a-folder-01' }] : [],
      upsert: async (table: string, rows: Record<string, unknown>[]) => { upserts.push({ table, rows }); },
    };
    const fetchImpl = async (url: string) => {
      const parent = /'([^']+)' in parents/.exec(decodeURIComponent(url.replace(/\+/g, ' ')))![1]!;
      return { ok: true, status: 200, json: async () => ({ files: tree[parent] ?? [] }) };
    };
    await importFormationDocuments({ formationId: 'hs-deal-1', db, accessToken: 'g', fetchImpl });
    const rows = upserts.find(item => item.table === 'hub_documents')!.rows;
    expect(rows.map(row => [row.title, row.session_id, row.kind])).toEqual([['Réponses.pdf', 10, 'AUDIT'], ['Audit commun.pdf', null, 'AUDIT']]);
  });
});

describe('guest aliases', () => {
  it('never maps an unknown guest to a trainer who already has an address', async () => {
    const upserts: { table: string; rows: unknown }[] = [];
    const db = {
      select: async (table: string) => table === 'hub_trainer_aliases' ? [{ value: 'trainer@perso.test' }] : [],
      upsert: async (table: string, rows: unknown) => { upserts.push({ table, rows }); },
      update: async () => undefined, insert: async () => [{}],
    };
    const fetchImpl = async () => ({ ok: true, status: 200, json: async () => ({ results: [], properties: {}, id: '1' }) });
    await applyLink({ body: { dealId: '1', folderId: null, eventIds: [], trainerId: 8, trainerLabel: 'Ruben Fictif', guestEmails: ['other@perso.test'] }, caller: { userId: 'u' }, db, hubspotToken: 't', accessToken: 'g', fetchImpl }).catch(() => undefined);
    const emailAliases = upserts.filter(item => item.table === 'hub_trainer_aliases' && JSON.stringify(item.rows).includes('"kind":"email"'));
    expect(emailAliases).toHaveLength(0);
  });
});
