import { escapeHtml as esc } from '../../utils/html';
import { LOGO_CERTIF_GLYPHS, LOGO_IA_GLYPHS, LOGO_VIEWBOX } from './logo-glyphs';

/** Shortest time the welcome stays up, so the logo animation can finish even when the data is already there. */
const MINIMUM_DISPLAY_MS = 2700;
const EXIT_MS = 420;

export interface Welcome {
  /** Greets the person, then fades the welcome out over the Hub once the animation has played. */
  finish(firstName: string): Promise<void>;
  /** Removes the welcome at once (an error screen follows). */
  cancel(): void;
}

/**
 * Brand welcome shown while the Hub loads after sign-in: the logo is written glyph by glyph
 * (outline traced like a pen, then filled), « ia » in one gradient stroke, then the greeting.
 * Mounted on <body> so it covers the Hub while it renders underneath.
 */
export function startWelcome(doc: Document = document): Welcome {
  const startedAt = performance.now();
  const layer = doc.createElement('div');
  layer.className = 'hub-welcome';
  layer.setAttribute('role', 'status');
  layer.setAttribute('aria-live', 'polite');
  // Each glyph is first traced as an outline (the pen), then filled; « ia » follows in one gradient stroke.
  const certif = LOGO_CERTIF_GLYPHS.map((d, index) => `<path class="wel-glyph" style="--i:${index}" pathLength="1" d="${d}"/>`).join('');
  const ia = LOGO_IA_GLYPHS.map((d, index) => `<path class="wel-glyph wel-ia" style="--i:${index}" pathLength="1" d="${d}"/>`).join('');
  layer.innerHTML = `<div class="hub-welcome-mark" aria-hidden="true">
      <svg viewBox="${LOGO_VIEWBOX}" class="hub-welcome-svg">
        <defs><linearGradient id="wel-ia-grad" x1="700" y1="0" x2="999" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#4b35ff"/><stop offset="1" stop-color="#b53bff"/></linearGradient></defs>
        <g class="wel-certif">${certif}</g><g class="wel-ia-group">${ia}</g>
      </svg>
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
