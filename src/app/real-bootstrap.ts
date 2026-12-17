import { createAuthClient, AuthError } from '../features/auth/auth-client';
import { currentSession, signOut, purgeLocalState } from '../features/auth/session-store';
import { fetchIdentity, IdentityError, type HubIdentity } from '../features/auth/identity';
import { renderBlockingState, renderGate } from '../features/auth/gate';
import { startWelcome, type Welcome } from '../features/auth/welcome';
import { parseRealSnapshot, type RealSnapshot } from '../data/real/snapshot';
import { buildLegacyDataset } from '../data/real/legacy-dataset';
import type { RealRuntime } from '../legacy/install-bridge';

export interface RealConfig { supabaseUrl: string; publishableKey: string }

/** Reads the public Supabase settings baked into a real-mode build. Missing values block the app explicitly. */
export function readRealConfig(env: Record<string, unknown>): RealConfig | null {
  const supabaseUrl = env.VITE_HUB_SUPABASE_URL, publishableKey = env.VITE_HUB_SUPABASE_PUBLISHABLE_KEY;
  return typeof supabaseUrl === 'string' && supabaseUrl && typeof publishableKey === 'string' && publishableKey ? { supabaseUrl, publishableKey } : null;
}

async function fetchSnapshot(accessToken: string): Promise<RealSnapshot> {
  const response = await fetch('/api/beta/snapshot', { headers: { Authorization: 'Bearer ' + accessToken }, cache: 'no-store', credentials: 'same-origin' });
  if (response.status === 401) throw new IdentityError('unauthenticated');
  if (response.status === 403) throw new IdentityError('no-access');
  if (!response.ok) throw new IdentityError('unavailable');
  return parseRealSnapshot(await response.json());
}

/** First name for the welcome: the trainer's usual name, or the AMO's e-mail name. */
function welcomeName(identity: HubIdentity, snapshot: RealSnapshot, email: string): string {
  if (identity.role === 'formateur') {
    const trainer = snapshot.trainers.find(item => item.id === identity.trainerId);
    const first = (trainer?.name.split(' ')[0] ?? '').trim();
    const plain = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    // Keep the accented spelling of the full name when the usual name is the same word (Maelle → Maëlle).
    return trainer?.preferredName && plain(trainer.preferredName) !== plain(first) ? trainer.preferredName.trim() : first;
  }
  const local = (email.split('@')[0] ?? '').split(/[._-]/)[0] ?? '';
  return local ? local.charAt(0).toUpperCase() + local.slice(1) : '';
}

/**
 * Resolves the signed-in identity and its server-filtered data, or keeps the user on an explicit screen.
 * Never falls back to demo data.
 */
export async function bootstrapRealMode(root: HTMLElement, config: RealConfig | null): Promise<RealRuntime | null> {
  if (!config) {
    renderBlockingState(root, 'Configuration incomplète', 'Cet environnement bêta n’est pas encore relié au service de connexion. Aucune donnée n’est affichée.');
    return null;
  }
  const client = createAuthClient({ url: config.supabaseUrl, publishableKey: config.publishableKey });
  const store = window.localStorage;
  let notice = '';
  for (;;) {
    let session = null;
    try {
      session = await currentSession(store, client);
    } catch (error) {
      if (!(error instanceof AuthError) || error.code !== 'expired') {
        renderBlockingState(root, 'Service indisponible', 'La connexion ne peut pas être vérifiée pour le moment.', { label: 'Réessayer', run: () => location.reload() });
        return null;
      }
      notice = 'Votre session a expiré. Reconnectez-vous.';
    }
    const signedInNow = !session;
    session ??= await renderGate(root, client, store, notice);
    // Brand welcome right after sign-in, and once per browser session when the Hub is reopened.
    let welcome: Welcome | null = null;
    try {
      if (signedInNow || !window.sessionStorage.getItem('certifia-hub-welcomed')) {
        welcome = startWelcome();
        window.sessionStorage.setItem('certifia-hub-welcomed', '1');
      }
    } catch { /* storage unavailable: no welcome */ }
    try {
      const identity: HubIdentity = await fetchIdentity(session.accessToken);
      const snapshot = await fetchSnapshot(session.accessToken);
      if (identity.role === 'formateur' && !snapshot.trainers.some(trainer => trainer.id === identity.trainerId)) {
        welcome?.cancel();
        renderBlockingState(root, 'Profil introuvable', 'Votre accès est actif mais votre fiche professionnelle n’est pas encore disponible. Contactez votre AMO.', { label: 'Se déconnecter', run: () => void signOut(store, client, window.caches).finally(() => location.reload()) });
        return null;
      }
      root.innerHTML = '';
      void welcome?.finish(welcomeName(identity, snapshot, session.email));
      return {
        mode: 'real',
        identity,
        dataset: buildLegacyDataset(snapshot, session.userId),
        sources: snapshot.sources,
        generatedAt: snapshot.generatedAt,
        signOut: () => signOut(store, client, window.caches),
      };
    } catch (error) {
      welcome?.cancel();
      if (error instanceof IdentityError && error.code === 'unauthenticated') {
        purgeLocalState(store);
        notice = 'Votre session n’est plus valide. Reconnectez-vous.';
        continue;
      }
      if (error instanceof IdentityError && error.code === 'no-access') {
        renderBlockingState(root, 'Accès non activé', 'Ce compte n’a pas d’accès actif à la bêta. Contactez votre AMO.', { label: 'Se déconnecter', run: () => void signOut(store, client, window.caches).finally(() => location.reload()) });
        return null;
      }
      renderBlockingState(root, 'Données indisponibles', 'Les données du Hub ne peuvent pas être chargées pour le moment. Aucune donnée de démonstration n’est affichée à la place.', { label: 'Réessayer', run: () => location.reload() });
      return null;
    }
  }
}
