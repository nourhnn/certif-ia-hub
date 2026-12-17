import { escapeHtml as esc } from '../../utils/html';

/** Shortest time the welcome stays up, so the logo animation can finish even when the data is already there. */
const MINIMUM_DISPLAY_MS = 2100;
const EXIT_MS = 420;

export interface Welcome {
  /** Greets the person, then fades the welcome out over the Hub once the animation has played. */
  finish(firstName: string): Promise<void>;
  /** Removes the welcome at once (an error screen follows). */
  cancel(): void;
}

/**
 * Brand welcome shown while the Hub loads after sign-in: « Certif » appears letter by letter,
 * « ia » is written like a pen stroke, a light sweeps the logo, then the greeting.
 * Mounted on <body> so it covers the Hub while it renders underneath.
 */
export function startWelcome(doc: Document = document): Welcome {
  const startedAt = performance.now();
  const layer = doc.createElement('div');
  layer.className = 'hub-welcome';
  layer.setAttribute('role', 'status');
  layer.setAttribute('aria-live', 'polite');
  layer.innerHTML = `<div class="hub-welcome-mark" aria-hidden="true">
      <span class="hub-welcome-certif">
        <img class="hub-welcome-ink" src="assets/brand/logo-certif-ink.png" alt="">
        <img class="hub-welcome-white" src="assets/brand/logo-certif-white.png" alt="">
      </span>
      <img class="hub-welcome-ia" src="assets/brand/logo-ia.png" alt="">
      <span class="hub-welcome-shine"></span>
    </div>
    <p class="hub-welcome-greeting"><span class="hub-welcome-text">Ouverture de votre espace…</span></p>
    <span class="hub-welcome-bar" aria-hidden="true"><span></span></span>
    <span class="sr-only">Connexion réussie. Ouverture du Hub Certif-ia.</span>`;
  doc.body.appendChild(layer);
  let gone = false;
  const remove = () => { if (!gone) { gone = true; layer.remove(); } };

  return {
    async finish(firstName: string) {
      if (gone) return;
      const greeting = layer.querySelector('.hub-welcome-text') as HTMLElement;
      greeting.innerHTML = firstName ? `Bonjour <strong>${esc(firstName)}</strong>` : 'Bienvenue';
      layer.classList.add('is-ready');
      const wait = Math.max(0, MINIMUM_DISPLAY_MS - (performance.now() - startedAt));
      await new Promise(resolve => setTimeout(resolve, wait));
      layer.classList.add('is-leaving');
      await new Promise(resolve => setTimeout(resolve, EXIT_MS));
      remove();
    },
    cancel: remove,
  };
}
