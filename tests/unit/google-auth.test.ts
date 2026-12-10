import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);
const { googleAccessToken } = require('../../server/google-auth.cjs') as { googleAccessToken: (request: unknown, options: { env: Record<string, string>; fetchImpl: typeof fetch }) => Promise<string> };
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

describe('keyless Google access', () => {
  it('exchanges the Vercel OIDC token, then impersonates the read-only account with read scopes only', async () => {
    const calls: { url: string; body: Record<string, unknown>; auth?: string }[] = [];
    const fetchImpl = (async (url: string, init: RequestInit) => {
      calls.push({ url, body: JSON.parse(String(init.body)), auth: (init.headers as Record<string, string>).Authorization });
      return url.includes('sts.googleapis.com') ? json(200, { access_token: 'federated' }) : json(200, { accessToken: 'short-lived' });
    }) as unknown as typeof fetch;
    const token = await googleAccessToken({ headers: { 'x-vercel-oidc-token': 'oidc' } }, { env: {}, fetchImpl });
    expect(token).toBe('short-lived');
    expect(calls[0]?.body).toMatchObject({ subjectToken: 'oidc', audience: '//iam.googleapis.com/projects/233540114038/locations/global/workloadIdentityPools/vercel/providers/vercel' });
    expect(calls[1]?.url).toContain('hub-beta-reader%40certif-ia-hub.iam.gserviceaccount.com:generateAccessToken');
    expect(calls[1]?.auth).toBe('Bearer federated');
    expect(calls[1]?.body.scope).toEqual(['https://www.googleapis.com/auth/drive.readonly', 'https://www.googleapis.com/auth/calendar.readonly']);
  });

  it('fails explicitly without an OIDC token or when Google refuses', async () => {
    await expect(googleAccessToken({ headers: {} }, { env: {}, fetchImpl: fetch })).rejects.toMatchObject({ code: 'unauthorized' });
    const refused = (async () => json(403, {})) as unknown as typeof fetch;
    await expect(googleAccessToken({ headers: {} }, { env: { VERCEL_OIDC_TOKEN: 'x' }, fetchImpl: refused })).rejects.toMatchObject({ code: 'unavailable' });
  });
});
