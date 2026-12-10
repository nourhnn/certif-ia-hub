import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);
const { run } = require('../../server/deliverables.cjs') as { run: (action: string, body: Record<string, unknown>, caller: Record<string, unknown>, deps: { db: unknown; store: unknown }) => Promise<Record<string, unknown>> };

const D = 'D-00000000-0000-4000-8000-000000000d01';
const amo = { role: 'amo', userId: 'u-amo', trainerId: null };
const owner = { role: 'formateur', userId: 'u-901', trainerId: 901 };
const other = { role: 'formateur', userId: 'u-902', trainerId: 902 };

function fixture(status = 'À fournir', assignment = true) {
  const state = { deliverable: { id: D, formation_id: 'hs-deal-10', session_id: 1, trainer_id: 901, kind: 'PROGRAMME', title: 'Programme', status }, versions: [] as Record<string, unknown>[], updates: [] as unknown[] };
  const db = {
    select: async (table: string, query: string) => {
      if (table === 'hub_deliverables') return query.includes(D) ? [state.deliverable] : [];
      if (table === 'hub_assignments') return assignment && query.includes('trainer_id=eq.901') ? [{ id: 'A1' }] : [];
      if (table === 'hub_deliverable_versions') return [...state.versions].reverse().slice(0, 1);
      if (table === 'hub_sessions') return [{ formation_id: 'hs-deal-10' }];
      return [];
    },
    insert: async (table: string, row: Record<string, unknown>) => { if (table === 'hub_deliverable_versions') state.versions.push({ id: 'v' + row.number, status: 'En vérification', ...row }); return [row]; },
    update: async (table: string, _filter: string, patch: Record<string, unknown>) => {
      state.updates.push([table, patch]);
      if (table === 'hub_deliverables') Object.assign(state.deliverable, patch);
      if (table === 'hub_deliverable_versions') Object.assign(state.versions.at(-1) ?? {}, patch);
    },
  };
  const uploaded = new Map<string, number>();
  const store = { signUpload: async (path: string) => 'https://db.test/upload/' + path, size: async (path: string) => uploaded.get(path) ?? null, signDownload: async () => '' };
  return { state, deps: { db, store }, uploaded };
}
const pdf = { deliverableId: D, mimeType: 'application/pdf', size: 1000, filename: 'programme.pdf' };

describe('deliverable commands', () => {
  it('lets the owning trainer upload, then the AMO refuse with a reason and validate the next version', async () => {
    const { state, deps, uploaded } = fixture();
    const first = await run('request-upload', pdf, owner, deps);
    expect(first.uploadUrl).toContain(String(first.path));
    await expect(run('confirm-upload', { ...pdf, path: first.path }, owner, deps)).rejects.toMatchObject({ httpStatus: 409 });
    uploaded.set(String(first.path), 1000);
    expect(await run('confirm-upload', { ...pdf, path: first.path }, owner, deps)).toEqual({ number: 1, status: 'En vérification' });
    await expect(run('request-upload', pdf, owner, deps)).rejects.toMatchObject({ httpStatus: 409 });
    await expect(run('decide', { deliverableId: D, decision: 'Refusé' }, amo, deps)).rejects.toMatchObject({ httpStatus: 422 });
    expect(await run('decide', { deliverableId: D, decision: 'Refusé', comment: 'Ajouter le déroulé' }, amo, deps)).toEqual({ status: 'Refusé' });
    const second = await run('request-upload', pdf, owner, deps);
    uploaded.set(String(second.path), 900);
    expect((await run('confirm-upload', { ...pdf, path: second.path }, owner, deps)).number).toBe(2);
    expect(await run('decide', { deliverableId: D, decision: 'Validé' }, amo, deps)).toEqual({ status: 'Validé' });
    expect(state.deliverable.status).toBe('Validé');
  });

  it('hides the deliverable from another trainer and from an owner without active assignment', async () => {
    await expect(run('request-upload', pdf, other, fixture().deps)).rejects.toMatchObject({ httpStatus: 404 });
    await expect(run('request-upload', pdf, owner, fixture('À fournir', false).deps)).rejects.toMatchObject({ httpStatus: 404 });
  });

  it('refuses decisions and sharing from a trainer, unknown formats and oversized files', async () => {
    const { deps } = fixture('En vérification');
    await expect(run('decide', { deliverableId: D, decision: 'Validé' }, owner, deps)).rejects.toMatchObject({ httpStatus: 403 });
    await expect(run('share-document', { documentId: 'drive-AAAAAAAAAAAA', visible: true }, owner, deps)).rejects.toMatchObject({ httpStatus: 403 });
    const fresh = fixture().deps;
    await expect(run('request-upload', { ...pdf, mimeType: 'text/html' }, owner, fresh)).rejects.toMatchObject({ httpStatus: 422 });
    await expect(run('request-upload', { ...pdf, size: 13 * 1024 * 1024 }, owner, fresh)).rejects.toMatchObject({ httpStatus: 422 });
  });

  it('rejects a confirmation pointing to another deliverable folder', async () => {
    const { deps } = fixture();
    await expect(run('confirm-upload', { ...pdf, path: 'deliverables/D-00000000-0000-4000-8000-000000000d02/00000000-0000-4000-8000-0000000000e1' }, owner, deps)).rejects.toMatchObject({ httpStatus: 422 });
  });

  it('requires an active assignment before asking a trainer for a deliverable', async () => {
    await expect(run('require', { sessionId: 1, trainerId: 902, kind: 'PROGRAMME' }, amo, fixture().deps)).rejects.toMatchObject({ httpStatus: 409 });
    expect((await run('require', { sessionId: 1, trainerId: 901, kind: 'PROGRAMME', dueDate: '2026-12-29' }, amo, fixture().deps)).deliverableId).toMatch(/^D-/);
  });
});

describe('validated deliverable rules', () => {
  it('expects formation-level pieces once and a bilan per session', async () => {
    const { standardDeliverables } = await import('../../src/domain/deliverable-workflow');
    expect(Object.entries(standardDeliverables).filter(([, policy]) => policy.scope === 'formation').map(([type]) => type).sort()).toEqual(['AUDIT', 'CADRAGE', 'PROGRAMME', 'SUPPORT']);
    expect(standardDeliverables.BILANS.scope).toBe('session');
  });

  it('accepts a programme as a PDF or a Google Doc only', async () => {
    const { programmeFormatAccepted } = await import('../../src/domain/deliverable-workflow');
    expect(programmeFormatAccepted({ filename: 'Programme.pdf' })).toBe(true);
    expect(programmeFormatAccepted({ filename: 'Programme Exae', mimeType: 'application/vnd.google-apps.document' })).toBe(true);
    expect(programmeFormatAccepted({ filename: 'Programme.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' })).toBe(false);
    expect(programmeFormatAccepted(undefined)).toBe(false);
  });
});
