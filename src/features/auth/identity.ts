import type { FetchLike } from './auth-client';

/** Identity resolved by the server from the Supabase session and the active Hub membership. */
export type HubIdentity = { role: 'amo' } | { role: 'formateur'; trainerId: number };
export type IdentityFailure = 'unauthenticated' | 'no-access' | 'unavailable';
export class IdentityError extends Error {
  constructor(readonly code: IdentityFailure) { super(code); this.name = 'IdentityError'; }
}

export async function fetchIdentity(accessToken: string, fetchImpl: FetchLike = (input, init) => fetch(input, init)): Promise<HubIdentity> {
  let response: Response;
  try {
    response = await fetchImpl('/api/beta/membership', { method: 'GET', headers: { Authorization: 'Bearer ' + accessToken }, cache: 'no-store', credentials: 'same-origin' });
  } catch {
    throw new IdentityError('unavailable');
  }
  if (response.status === 401) throw new IdentityError('unauthenticated');
  if (response.status === 403) throw new IdentityError('no-access');
  if (!response.ok) throw new IdentityError('unavailable');
  const body = await response.json().catch(() => null) as { role?: unknown; trainerId?: unknown } | null;
  if (body?.role === 'amo') return { role: 'amo' };
  if (body?.role === 'formateur' && Number.isSafeInteger(body.trainerId) && Number(body.trainerId) > 0) return { role: 'formateur', trainerId: Number(body.trainerId) };
  throw new IdentityError('unavailable');
}
