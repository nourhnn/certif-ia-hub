import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);
const { mapDeal, normalizeLabel } = require('../../server/import/hubspot.cjs') as { mapDeal: (deal: unknown, company: unknown, aliases: Map<string, number>, at: string) => Record<string, Record<string, unknown> | string | null>; normalizeLabel: (v: string) => string };
const { documentKind } = require('../../server/import/drive.cjs') as { documentKind: (title: string, folder: string) => string };

const at = '2026-12-10T03:00:00.000Z';
// Fictional deal shaped like the HubSpot portal's custom properties.
const deal = { id: '1000', properties: { dealname: 'CLIENT FICTIF', nom_de_la_formation_2: 'IA BOOSTER', nom_du_formateur_2: '  Alpha  Fictif ', lieu_de_la_formation: '1 rue Test', heure_de_formation: '9h - 17h', nombre_de_personne__session: '12', nombre_de_sessions_vendues: '' } };

describe('HubSpot deal mapping', () => {
  it('keeps the HubSpot spelling and resolves the trainer only through a validated alias', () => {
    const unresolved = mapDeal(deal, { id: '55', properties: { name: 'Client Fictif SAS' } }, new Map(), at);
    expect(unresolved.formation).toMatchObject({ id: 'hs-deal-1000', client_id: 'hs-company-55', title: 'IA BOOSTER', participants: 12, sessions_sold: null, planned_trainer_label: 'Alpha  Fictif', planned_trainer_id: null });
    expect(unresolved.unresolvedTrainer).toBe('Alpha  Fictif');
    const resolved = mapDeal(deal, null, new Map([[normalizeLabel('alpha fictif'), 901]]), at);
    expect(resolved.formation).toMatchObject({ planned_trainer_id: 901, client_id: 'hs-deal-1000' });
    expect(resolved.client).toMatchObject({ name: 'CLIENT FICTIF', hubspot_company_id: null });
    expect(resolved.unresolvedTrainer).toBeNull();
  });

  it('never stores session dates or amounts from HubSpot', () => {
    const mapped = mapDeal({ ...deal, properties: { ...deal.properties, date_de_formation: '2026-11-24', amount: '8100' } }, null, new Map(), at);
    expect(JSON.stringify(mapped)).not.toMatch(/2026-11-24|8100/);
  });

  it('rejects a deal without identifier or client name', () => {
    expect(() => mapDeal({ id: 'x', properties: {} }, null, new Map(), at)).toThrow();
    expect(() => mapDeal({ id: '1', properties: {} }, null, new Map(), at)).toThrow();
  });
});

describe('Drive document kinds', () => {
  it('uses the title first, then the client sub-folder', () => {
    expect(documentKind('Cadrage — Client', 'Audit')).toBe('CADRAGE');
    expect(documentKind('Programme — EXAE (pré-rempli).html', 'Programme')).toBe('AUTRE');
    expect(documentKind('Modèle de programme', 'Programme')).toBe('AUTRE');
    expect(documentKind('Programme IA Booster.pdf', 'Programme')).toBe('PROGRAMME');
    expect(documentKind('Audit Client — réponses.pdf', 'Audit')).toBe('AUDIT');
    expect(documentKind('slides-jour-1.pdf', 'Support')).toBe('SUPPORT');
    expect(documentKind('note.txt', 'Divers')).toBe('AUTRE');
  });
});

describe('server-side Supabase writer', () => {
  const { adminClient } = require('../../server/import/supabase-admin.cjs') as { adminClient: (env: Record<string, string>, fetchImpl: typeof fetch) => { upsert: (t: string, rows: unknown[]) => Promise<unknown> } };
  it('accepts the empty body of a minimal upsert response', async () => {
    const db = adminClient({ HUB_SUPABASE_URL: 'https://db.test', HUB_SUPABASE_SECRET_KEY: 'k' }, (async () => new Response(null, { status: 201 })) as unknown as typeof fetch);
    await expect(db.upsert('hub_clients', [{ id: 'hs-company-1' }])).resolves.toBeNull();
  });
});

describe('HubSpot contact mapping', () => {
  const { mapContact } = require('../../server/import/hubspot.cjs') as { mapContact: (contact: unknown, clientId: string, deal: Set<string>, at: string) => Record<string, unknown> | null };
  it('keeps identity, role and professional coordinates only, and flags the deal contact', () => {
    const row = mapContact({ id: '7', properties: { firstname: 'Prénom', lastname: 'Fictif', email: 'Prenom@Example.TEST', phone: '', mobilephone: '+33600000000', jobtitle: 'Associé', notes: 'ignored' } }, 'hs-company-1', new Set(['7']), at);
    expect(row).toEqual({ id: 'hs-contact-7', client_id: 'hs-company-1', full_name: 'Prénom Fictif', job_title: 'Associé', email: 'prenom@example.test', phone: '+33600000000', deal_contact: true, source_observed_at: at });
    expect(mapContact({ id: '8', properties: {} }, 'hs-company-1', new Set(), at)).toBeNull();
  });
});

describe('Notion trainer profiles sync', () => {
  const { mapNotionPage, importTrainerProfiles } = require('../../server/import/notion.cjs') as {
    mapNotionPage: (page: unknown, at: string) => { row?: Record<string, unknown>; invalid?: string; skipped?: boolean };
    importTrainerProfiles: (input: { db: unknown; token: string; fetchImpl: typeof fetch; now: () => string }) => Promise<Record<string, unknown>>;
  };
  const page = (id: number, pageId: string, extra: Record<string, unknown> = {}) => ({
    object: 'page', id: pageId, archived: false, in_trash: false,
    properties: {
      'ID source': { number: id }, Formateur: { title: [{ plain_text: 'Profil ' + id }] }, 'Prénom usuel': { rich_text: [] },
      'Activité': { select: { name: 'Actif' } }, Ville: { rich_text: [{ plain_text: 'Lyon' }] },
      Expertises: { multi_select: [{ name: 'RH' }] }, LLM: { multi_select: [{ name: 'Claude' }] },
      'Missions source': { number: 12 }, 'Note source': { number: 4.8 }, ...extra,
    },
  });
  const pageA = '11111111111111111111111111111111', pageB = '22222222-2222-2222-2222-222222222222';

  it('maps the projected fields only and never the historical indicators', () => {
    const { row } = mapNotionPage(page(1, pageA), at);
    expect(row).toEqual({ trainer_id: 1, notion_page_id: '11111111-1111-1111-1111-111111111111', display_name: 'Profil 1', preferred_name: null, activity: 'Actif', city: 'Lyon', skills: ['RH'], models: ['Claude'], source_observed_at: at });
    expect(mapNotionPage(page(0, pageA), at).invalid).toBeTruthy();
    expect(mapNotionPage({ ...page(2, pageA), archived: true }, at).skipped).toBe(true);
  });

  it('updates known profiles, reports conflicts and absences, and pages through Notion', async () => {
    const upserts: unknown[][] = [];
    const db = {
      select: async () => [{ trainer_id: 1, notion_page_id: '11111111-1111-1111-1111-111111111111' }, { trainer_id: 2, notion_page_id: '99999999-9999-9999-9999-999999999999' }, { trainer_id: 3, notion_page_id: '33333333-3333-3333-3333-333333333333' }],
      upsert: async (_table: string, rows: unknown[]) => { upserts.push(rows); },
    };
    const responses = [
      { results: [page(1, pageA)], has_more: true, next_cursor: 'c1' },
      { results: [page(2, pageB), page(4, '44444444444444444444444444444444')], has_more: false, next_cursor: null },
    ];
    const fetchImpl = (async () => new Response(JSON.stringify(responses.shift()), { status: 200 })) as unknown as typeof fetch;
    const result = await importTrainerProfiles({ db, token: 't', fetchImpl, now: () => at });
    expect(result).toMatchObject({ read: 3, upserted: 2, created: 1, absentFromSource: [3], conflicts: [{ trainerId: 2 }] });
    expect((upserts[0] as { trainer_id: number }[]).map(row => row.trainer_id)).toEqual([1, 4]);
  });
});
