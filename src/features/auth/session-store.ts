import type { AuthClient, AuthSession } from './auth-client';
import { AuthError } from './auth-client';

/** Keys that may hold real data or credentials. Everything under these prefixes is purged at sign-out. */
export const authStorageKey = 'certifia-hub-auth';
export const realDataPrefix = 'certifia-hub-real';
const refreshMarginMs = 60_000;

export interface KeyValueStore { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void; readonly length: number; key(index: number): string | null }

export function loadSession(store: KeyValueStore): AuthSession | null {
  try {
    const value = JSON.parse(store.getItem(authStorageKey) ?? 'null') as Partial<AuthSession> | null;
    if (!value || typeof value.accessToken !== 'string' || typeof value.refreshToken !== 'string' || typeof value.expiresAt !== 'number' || typeof value.userId !== 'string' || typeof value.email !== 'string') return null;
    return value as AuthSession;
  } catch {
    return null;
  }
}
export function saveSession(store: KeyValueStore, session: AuthSession): void {
  store.setItem(authStorageKey, JSON.stringify(session));
}

/** Returns a session valid for at least one more minute, refreshing it when needed. */
export async function currentSession(store: KeyValueStore, client: AuthClient, now: number = Date.now()): Promise<AuthSession | null> {
  const session = loadSession(store);
  if (!session) return null;
  if (session.expiresAt - refreshMarginMs > now) return session;
  try {
    const next = await client.refresh(session);
    saveSession(store, next);
    return next;
  } catch (error) {
    if (error instanceof AuthError && error.code === 'expired') purgeLocalState(store);
    throw error;
  }
}

export function purgeLocalState(store: KeyValueStore): void {
  const keys: string[] = [];
  for (let index = 0; index < store.length; index++) {
    const key = store.key(index);
    if (key && (key === authStorageKey || key.startsWith(realDataPrefix))) keys.push(key);
  }
  for (const key of keys) store.removeItem(key);
}

/** Sign-out: revoke server side when possible, purge local credentials, real data and HTTP caches. */
export async function signOut(store: KeyValueStore, client: AuthClient, caches?: CacheStorage): Promise<void> {
  const session = loadSession(store);
  purgeLocalState(store);
  if (session) await client.signOut(session);
  if (caches) {
    for (const name of await caches.keys().catch(() => [] as string[])) {
      if (name.startsWith(realDataPrefix)) await caches.delete(name).catch(() => false);
    }
  }
}
