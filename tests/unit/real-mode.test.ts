import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { AuthError, createAuthClient, normalizeCode, normalizeEmail } from '../../src/features/auth/auth-client';
import { authStorageKey, currentSession, purgeLocalState, type KeyValueStore } from '../../src/features/auth/session-store';
import { buildLegacyDataset } from '../../src/data/real/legacy-dataset';
import { parseRealSnapshot, type RealSnapshot } from '../../src/data/real/snapshot';

const require = createRequire(import.meta.url);
const { resolveCaller } = require('../../server/beta-session.cjs') as { resolveCaller: (request: unknown, env: Record<string, string>, fetchImpl: typeof fetch) => Promise<{ ok: boolean; status?: number; role?: string; trainerId?: number | null }> };

function memoryStore(initial: Record<string, string> = {}): KeyValueStore & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: key => void data.delete(key),
    get length() { return data.size; },
    key: index => [...data.keys()][index] ?? null,
  };
}
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const pending = { state: 'pending' as const, lastSuccessAt: null };
const snapshot: RealSnapshot = {
  version: 1, generatedAt: '2026-12-10T03:00:00Z',
  sources: { hubspot: pending, notion: { state: 'ok', lastSuccessAt: '2026-12-08T17:00:00Z' }, drive: pending, 'google-calendar': pending, typeform: pending },
  trainers: [{ id: 7, name: 'Profil Fictif', preferredName: null, city: null, activity: 'Actif', skills: ['Copilot'], models: [] }],
  clients: [], formations: [], sessions: [], assignments: [], proposals: [], deliverables: [], availability: [], documents: [],
};

describe('auth client', () => {
  it('normalizes inputs and rejects malformed ones', () => {
    expect(normalizeEmail('  Stan@Example.TEST ')).toBe('stan@example.test');
    expect(() => normalizeEmail('stan')).toThrow(AuthError);
    expect(normalizeCode('123 456')).toBe('123456');
    expect(() => normalizeCode('12ab56')).toThrow(AuthError);
  });

  it('never creates accounts and does not reveal unknown addresses', async () => {
    const bodies: unknown[] = [];
    const client = createAuthClient({ url: 'https://auth.test', publishableKey: 'pk' }, async (_url, init) => { bodies.push(JSON.parse(String(init.body))); return json(422, {}); });
    await expect(client.requestCode('unknown@example.test')).resolves.toBeUndefined();
    expect(bodies[0]).toEqual({ email: 'unknown@example.test', create_user: false });
  });

  it('maps a refused code and a rate limit to explicit errors', async () => {
    const refused = createAuthClient({ url: 'https://auth.test', publishableKey: 'pk' }, async () => json(403, {}));
    await expect(refused.verifyCode('a@example.test', '123456')).rejects.toMatchObject({ code: 'invalid-code' });
    const limited = createAuthClient({ url: 'https://auth.test', publishableKey: 'pk' }, async () => json(429, {}));
    await expect(limited.requestCode('a@example.test')).rejects.toMatchObject({ code: 'rate-limited' });
  });

  it('refuses a non-HTTPS auth origin', () => {
    expect(() => createAuthClient({ url: 'http://auth.test', publishableKey: 'pk' })).toThrow();
  });
});

describe('session store', () => {
  it('refreshes an expiring session and purges everything when the refresh is refused', async () => {
    const stale = { accessToken: 'a', refreshToken: 'r', expiresAt: 1_000, userId: 'u', email: 'e@example.test' };
    const store = memoryStore({ [authStorageKey]: JSON.stringify(stale), 'certifia-hub-real-u': '{}', 'certifia-hub-appearance': 'violet' });
    const client = createAuthClient({ url: 'https://auth.test', publishableKey: 'pk' }, async () => json(400, {}));
    await expect(currentSession(store, client, 10_000)).rejects.toMatchObject({ code: 'expired' });
    expect([...store.data.keys()]).toEqual(['certifia-hub-appearance']);
  });

  it('keeps unrelated preferences when purging', () => {
    const store = memoryStore({ [authStorageKey]: 'x', 'certifia-hub-real-a': 'y', 'certifia-hub-html-v1-demo': 'demo' });
    purgeLocalState(store);
    expect([...store.data.keys()]).toEqual(['certifia-hub-html-v1-demo']);
  });
});

describe('real dataset', () => {
  it('rejects a snapshot that does not match the contract', () => {
    expect(() => parseRealSnapshot({ ...snapshot, trainers: 'x' })).toThrow();
    expect(() => parseRealSnapshot({ ...snapshot, sources: { ...snapshot.sources, hubspot: { state: 'fine' } } })).toThrow();
    expect(parseRealSnapshot(JSON.parse(JSON.stringify(snapshot))).trainers).toHaveLength(1);
  });

  it('carries no demo value and keeps unknowns unknown', () => {
    const dataset = buildLegacyDataset(snapshot, 'user-1');
    expect(dataset.DEMO_KEY).toBe('certifia-hub-real-user-1');
    expect(dataset.trainers[0]).toMatchObject({ rate: null, available: 'unknown', rating: '', city: '', history: [], verified: [] });
    expect(dataset.missionRatings).toEqual({});
    expect(dataset.historyScenarios).toEqual([]);
    expect(dataset.initialData.sync.find(item => item.name === 'HubSpot')?.status).toBe('En attente de raccordement');
    expect(JSON.stringify(dataset)).not.toMatch(/Laurent|Groupe Atlas|example\.com/);
  });

  it('answers a programme or support request with a document already filed in Drive', () => {
    const request = (id: string, kind: string, filedInDrive?: boolean) => ({ id, formationId: 'hs-deal-1', sessionId: 1, trainerId: 7, kind, title: kind, status: 'À fournir', dueDate: '2026-11-10', filedInDrive, versions: [] });
    const dataset = buildLegacyDataset({
      ...snapshot,
      deliverables: [request('D-a', 'PROGRAMME', true), request('D-b', 'SUPPORT', false), request('D-c', 'SUPPORT')],
      documents: [],
    }, 'user-1');
    const byId = (id: string) => dataset.initialData.deliverables.find((item: { id: string }) => item.id === id);
    expect(byId('D-a')).toMatchObject({ status: 'Validé', filedInDrive: true, versions: [] });
    expect(byId('D-b')).toMatchObject({ status: 'À fournir' });
    expect(byId('D-c')).toMatchObject({ status: 'À fournir' });
  });
});

describe('beta server guard', () => {
  const env = { HUB_SUPABASE_URL: 'https://db.test', HUB_SUPABASE_PUBLISHABLE_KEY: 'pk' };
  const request = (authorization?: string) => ({ headers: authorization ? { authorization } : {} });
  const user = { id: '00000000-0000-4000-8000-000000000001' };

  it('rejects missing tokens and unknown sessions', async () => {
    expect(await resolveCaller(request(), env, fetch)).toMatchObject({ ok: false, status: 401 });
    const fetchImpl = (async () => json(401, {})) as unknown as typeof fetch;
    expect(await resolveCaller(request('Bearer abc'), env, fetchImpl)).toMatchObject({ ok: false, status: 401 });
  });

  it('returns 403 without an active membership and the server role otherwise', async () => {
    const none = (async (url: URL) => String(url).includes('/auth/') ? json(200, user) : json(200, [])) as unknown as typeof fetch;
    expect(await resolveCaller(request('Bearer abc'), env, none)).toMatchObject({ ok: false, status: 403 });
    const trainer = (async (url: URL) => String(url).includes('/auth/') ? json(200, user) : json(200, [{ role: 'formateur', trainer_id: 12 }])) as unknown as typeof fetch;
    expect(await resolveCaller(request('Bearer abc'), env, trainer)).toMatchObject({ ok: true, role: 'formateur', trainerId: 12 });
  });

  it('fails closed on an inconsistent membership or an insecure configuration', async () => {
    const broken = (async (url: URL) => String(url).includes('/auth/') ? json(200, user) : json(200, [{ role: 'amo', trainer_id: 3 }])) as unknown as typeof fetch;
    expect(await resolveCaller(request('Bearer abc'), env, broken)).toMatchObject({ ok: false, status: 503 });
    expect(await resolveCaller(request('Bearer abc'), { ...env, HUB_SUPABASE_URL: 'http://db.test' }, broken)).toMatchObject({ ok: false, status: 503 });
  });
});
