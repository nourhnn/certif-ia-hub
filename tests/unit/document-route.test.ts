import { createRequire } from 'node:module';
import { afterEach, describe, expect, it, vi } from 'vitest';

const require = createRequire(import.meta.url);
const handler = require('../../api/beta/document.js') as ((req: unknown, res: unknown) => Promise<void>) & { safeFilename: (t: string, e: string) => string };
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function fakeResponse() {
  const res = { statusCode: 0, headers: {} as Record<string, string>, body: undefined as unknown,
    setHeader(k: string, v: string) { this.headers[k.toLowerCase()] = v; },
    status(code: number) { this.statusCode = code; return this; },
    json(b: unknown) { this.body = b; return this; },
    send(b: unknown) { this.body = b; return this; } };
  return res;
}
function stubFetch(documents: unknown[], drive: Response = new Response('PDF', { status: 200, headers: { 'content-length': '3' } })) {
  const calls: string[] = [];
  vi.stubGlobal('fetch', async (input: URL | string) => {
    const url = String(input); calls.push(url);
    if (url.includes('/auth/v1/user')) return json(200, { id: '00000000-0000-4000-8000-000000000001' });
    if (url.includes('hub_memberships')) return json(200, [{ role: 'formateur', trainer_id: 7 }]);
    if (url.includes('hub_documents')) return json(200, documents);
    if (url.includes('sts.googleapis.com')) return json(200, { access_token: 'f' });
    if (url.includes('iamcredentials')) return json(200, { accessToken: 'g' });
    return drive;
  });
  return calls;
}
const request = (id: string) => ({ method: 'GET', query: { id }, headers: { authorization: 'Bearer token', 'x-vercel-oidc-token': 'oidc' } });

describe('authorized document download', () => {
  afterEach(() => { vi.unstubAllGlobals(); delete process.env.HUB_SUPABASE_URL; delete process.env.HUB_SUPABASE_PUBLISHABLE_KEY; });
  const env = () => { process.env.HUB_SUPABASE_URL = 'https://db.test'; process.env.HUB_SUPABASE_PUBLISHABLE_KEY = 'pk'; };

  it('answers 404 without touching Drive when RLS returns no row (not shared, other trainer, guessed link)', async () => {
    env(); const calls = stubFetch([]); const res = fakeResponse();
    await handler(request('drive-AAAAAAAAAAAA'), res);
    expect(res.statusCode).toBe(404);
    expect(calls.some(url => url.includes('googleapis.com/drive'))).toBe(false);
  });

  it('streams an allowed file as an attachment that is never cached nor rendered', async () => {
    env(); stubFetch([{ id: 'drive-AAAAAAAAAAAA', title: 'Programme — Client (pré-rempli).html', mime_type: 'text/html', drive_file_id: 'AAAAAAAAAAAA' }]); const res = fakeResponse();
    await handler(request('drive-AAAAAAAAAAAA'), res);
    expect(res.statusCode).toBe(200);
    expect(res.headers['cache-control']).toBe('private, no-store');
    expect(res.headers['content-disposition']).toMatch(/^attachment;/);
    expect(res.headers['content-security-policy']).toContain('sandbox');
  });

  it('rejects malformed identifiers and anonymous callers', async () => {
    const res = fakeResponse();
    await handler({ method: 'GET', query: { id: '../etc' }, headers: {} }, res);
    expect(res.statusCode).toBe(404);
    const anon = fakeResponse();
    await handler({ method: 'GET', query: { id: 'drive-AAAAAAAAAAAA' }, headers: {} }, anon);
    expect(anon.statusCode).toBe(401);
  });

  it('builds safe download names', () => {
    expect(handler.safeFilename('Cadrage — EXAE "Conseil"', '.pdf')).toBe('Cadrage EXAE Conseil.pdf');
    expect(handler.safeFilename('', '')).toBe('document');
  });
});
