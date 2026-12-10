import { classicScripts } from './classic-scripts';

/** Real-data mode: activate a waiting worker and reload once, so stale code never reads new data. */
function adoptUpdatesImmediately(registration: ServiceWorkerRegistration): void {
  const activate = (worker: ServiceWorker | null) => worker?.postMessage('hub-skip-waiting');
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) return;
    reloading = true;
    location.reload();
  });
  if (registration.waiting && navigator.serviceWorker.controller) activate(registration.waiting);
  registration.addEventListener('updatefound', () => {
    const installing = registration.installing;
    installing?.addEventListener('statechange', () => {
      if (installing.state === 'installed' && navigator.serviceWorker.controller) activate(installing);
    });
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void registration.update().catch(() => undefined);
  });
}

export async function startApplication(options: { adoptUpdates?: boolean } = {}): Promise<void> {
  for (const path of classicScripts) {
    await new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = new URL(path, document.baseURI).href;
      script.async = false;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Impossible de charger ' + path));
      document.head.append(script);
    });
  }

  document.documentElement.dataset.hubReady = 'true';
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    const registration = await navigator.serviceWorker.register('./sw.js').catch((error: unknown) => {
      console.warn(error);
      return null;
    });
    if (registration && options.adoptUpdates) adoptUpdatesImmediately(registration);
  }
}
