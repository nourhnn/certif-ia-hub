/**
 * Minimal Supabase Auth (GoTrue) client for the private beta.
 * Email one-time codes only: no password, no self sign-up (`create_user: false`),
 * so only accounts invited by an AMO can receive a code.
 */
export interface AuthSession { accessToken: string; refreshToken: string; expiresAt: number; userId: string; email: string }
export type AuthErrorCode = 'invalid-email' | 'invalid-code' | 'rate-limited' | 'not-invited' | 'expired' | 'unavailable';
export class AuthError extends Error {
  constructor(readonly code: AuthErrorCode, message: string) { super(message); this.name = 'AuthError'; }
}
export interface AuthConfig { url: string; publishableKey: string }
export type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export function normalizeEmail(value: string): string {
  const email = value.trim().toLowerCase();
  if (!emailPattern.test(email) || email.length > 254) throw new AuthError('invalid-email', 'Adresse e-mail invalide.');
  return email;
}
export function normalizeCode(value: string): string {
  const code = value.replace(/\s+/g, '');
  if (!/^\d{6,10}$/.test(code)) throw new AuthError('invalid-code', 'Saisissez le code complet reçu par e-mail.');
  return code;
}

function readSession(body: unknown, now: number): AuthSession {
  const value = body as { access_token?: unknown; refresh_token?: unknown; expires_in?: unknown; expires_at?: unknown; user?: { id?: unknown; email?: unknown } } | null;
  const accessToken = value?.access_token, refreshToken = value?.refresh_token, userId = value?.user?.id, email = value?.user?.email;
  if (typeof accessToken !== 'string' || typeof refreshToken !== 'string' || typeof userId !== 'string' || typeof email !== 'string') {
    throw new AuthError('unavailable', 'Réponse d’authentification inattendue.');
  }
  const expiresAt = typeof value?.expires_at === 'number' ? value.expires_at * 1000
    : typeof value?.expires_in === 'number' ? now + value.expires_in * 1000 : now + 3600_000;
  return { accessToken, refreshToken, expiresAt, userId, email };
}

export function createAuthClient(config: AuthConfig, fetchImpl: FetchLike = (input, init) => fetch(input, init), clock: () => number = Date.now) {
  const origin = new URL(config.url);
  if (origin.protocol !== 'https:' && origin.hostname !== '127.0.0.1' && origin.hostname !== 'localhost') throw new Error('Auth URL must use HTTPS');
  async function call(path: string, body: unknown, token?: string): Promise<Response> {
    const headers: Record<string, string> = { apikey: config.publishableKey, 'Content-Type': 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    try {
      return await fetchImpl(new URL(path, origin).href, { method: 'POST', headers, body: JSON.stringify(body), redirect: 'error', cache: 'no-store' });
    } catch {
      throw new AuthError('unavailable', 'Service de connexion injoignable.');
    }
  }
  return {
    /** Never reveals whether an account exists: the UI shows the same message either way. */
    async requestCode(rawEmail: string): Promise<void> {
      const email = normalizeEmail(rawEmail);
      const response = await call('/auth/v1/otp', { email, create_user: false });
      if (response.status === 429) throw new AuthError('rate-limited', 'Trop de demandes. Réessayez dans quelques minutes.');
      if (response.status >= 500) throw new AuthError('unavailable', 'Service de connexion indisponible.');
      // 4xx for unknown accounts is swallowed on purpose (no account enumeration).
    },
    async verifyCode(rawEmail: string, rawCode: string): Promise<AuthSession> {
      const email = normalizeEmail(rawEmail), token = normalizeCode(rawCode);
      const response = await call('/auth/v1/verify', { type: 'email', email, token });
      if (response.status === 429) throw new AuthError('rate-limited', 'Trop de tentatives. Réessayez dans quelques minutes.');
      if (response.status >= 400 && response.status < 500) throw new AuthError('invalid-code', 'Code incorrect ou expiré.');
      if (!response.ok) throw new AuthError('unavailable', 'Service de connexion indisponible.');
      return readSession(await response.json(), clock());
    },
    async refresh(session: AuthSession): Promise<AuthSession> {
      const response = await call('/auth/v1/token?grant_type=refresh_token', { refresh_token: session.refreshToken });
      if (response.status >= 400 && response.status < 500) throw new AuthError('expired', 'Session expirée. Reconnectez-vous.');
      if (!response.ok) throw new AuthError('unavailable', 'Service de connexion indisponible.');
      return readSession(await response.json(), clock());
    },
    /** Revokes every refresh token of the account (global sign-out). Local purge happens regardless. */
    async signOut(session: AuthSession): Promise<void> {
      await call('/auth/v1/logout?scope=global', {}, session.accessToken).catch(() => undefined);
    },
  };
}
export type AuthClient = ReturnType<typeof createAuthClient>;
