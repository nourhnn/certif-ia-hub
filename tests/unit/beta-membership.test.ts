import { createRequire } from 'node:module';
import { afterEach, describe, expect, it, vi } from 'vitest';

interface ApiResponse {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => ApiResponse;
  json: (body: object) => void;
}

const handler: (
  request: { method: string; headers: { authorization?: string } },
  response: ApiResponse,
) => Promise<void> = createRequire(import.meta.url)('../../api/beta/membership.js');

const userId = '00000000-0000-0000-0000-000000000001';
const bearer = 'Bearer test.session.token';
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });

async function call(authorization?: string, method = 'GET') {
  const response = {
    setHeader: vi.fn(),
    status: vi.fn(() => response),
    json: vi.fn(),
  };
  await handler({ method, headers: { authorization } }, response);
  expect(response.setHeader).toHaveBeenCalledWith('Cache-Control', 'private, no-store');
  return response;
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('beta membership', () => {
  it('requires a bearer session and supports only GET', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    expect((await call()).status).toHaveBeenCalledWith(401);
    expect((await call(bearer, 'POST')).status).toHaveBeenCalledWith(405);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('uses the verified identity and forwards the caller’s token to RLS', async () => {
    vi.stubEnv('HUB_SUPABASE_URL', 'https://test.invalid');
    vi.stubEnv('HUB_SUPABASE_PUBLISHABLE_KEY', 'test-publishable-key');
    const fetch = vi.fn()
      .mockResolvedValueOnce(json({ id: userId, user_metadata: { role: 'amo' } }))
      .mockResolvedValueOnce(json([{ role: 'formateur', trainer_id: 8 }]));
    vi.stubGlobal('fetch', fetch);

    const response = await call(bearer);

    expect(response.status).toHaveBeenCalledWith(200);
    expect(response.json).toHaveBeenCalledWith({ role: 'formateur', trainerId: 8 });
    expect(String(fetch.mock.calls[0][0])).toBe('https://test.invalid/auth/v1/user');
    expect(String(fetch.mock.calls[1][0])).toContain('user_id=eq.' + userId);
    expect(fetch.mock.calls[1][1]).toMatchObject({
      headers: { authorization: bearer, apikey: 'test-publishable-key' },
      redirect: 'error',
    });
  });

  it('rejects expired sessions, anonymous users and accounts without active membership', async () => {
    vi.stubEnv('HUB_SUPABASE_URL', 'https://test.invalid');
    vi.stubEnv('HUB_SUPABASE_PUBLISHABLE_KEY', 'test-publishable-key');
    const fetch = vi.fn()
      .mockResolvedValueOnce(json({}, 401))
      .mockResolvedValueOnce(json({ id: userId, is_anonymous: true }))
      .mockResolvedValueOnce(json({ id: userId }))
      .mockResolvedValueOnce(json([]));
    vi.stubGlobal('fetch', fetch);

    expect((await call(bearer)).status).toHaveBeenCalledWith(401);
    expect((await call(bearer)).status).toHaveBeenCalledWith(403);
    expect((await call(bearer)).status).toHaveBeenCalledWith(403);
    expect(fetch).toHaveBeenCalledTimes(4);
  });

  it('returns a generic error when the service fails', async () => {
    vi.stubEnv('HUB_SUPABASE_URL', 'https://test.invalid');
    vi.stubEnv('HUB_SUPABASE_PUBLISHABLE_KEY', 'test-publishable-key');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('private upstream detail')));

    const response = await call(bearer);

    expect(response.status).toHaveBeenCalledWith(503);
    expect(response.json).toHaveBeenCalledWith({ error: 'Le service d’accès bêta est indisponible.' });
  });
});
