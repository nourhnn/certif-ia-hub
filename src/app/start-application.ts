import { classicScripts } from './classic-scripts';

export async function startApplication(): Promise<void> {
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
    await navigator.serviceWorker.register('./sw.js').catch(console.warn);
  }
}
