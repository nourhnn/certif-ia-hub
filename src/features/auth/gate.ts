import { escapeHtml as esc } from '../../utils/html';
import { AuthError, type AuthClient, type AuthSession } from './auth-client';
import { saveSession, type KeyValueStore } from './session-store';

/**
 * Sign-in screen for the real-data beta. Two steps: e-mail, then the code received.
 * The same neutral message is shown whether or not the address is invited.
 */
export function renderGate(root: HTMLElement, client: AuthClient, store: KeyValueStore, notice = ''): Promise<AuthSession> {
  return new Promise(resolve => {
    let email = '';
    const draw = (step: 'email' | 'code', message = '', error = '') => {
      root.innerHTML = `<main class="auth-gate" aria-labelledby="auth-title">
        <section class="auth-card">
          <img class="auth-logo auth-logo-light" src="assets/agenda-logo-light.png" alt="Certif-IA">
          <img class="auth-logo auth-logo-dark" src="assets/agenda-logo-dark.png" alt="">
          <p class="auth-eyebrow">Hub · Bêta privée</p>
          <h1 id="auth-title">${step === 'email' ? 'Connexion' : 'Saisissez votre code'}</h1>
          <p class="auth-lead">${step === 'email'
            ? 'Indiquez l’adresse e-mail sur laquelle vous avez reçu votre invitation.'
            : `Si cette adresse est invitée, un code vient d’être envoyé à <strong>${esc(email)}</strong>.`}</p>
          ${notice && step === 'email' ? `<p class="auth-notice" role="status">${esc(notice)}</p>` : ''}
          <form class="auth-form" novalidate>
            ${step === 'email'
              ? '<label for="auth-email">Adresse e-mail</label><input class="field" id="auth-email" name="email" type="email" autocomplete="email" inputmode="email" required autofocus>'
              : '<label for="auth-code">Code à 6 chiffres</label><input class="field auth-code" id="auth-code" name="code" type="text" autocomplete="one-time-code" inputmode="numeric" pattern="[0-9]*" maxlength="10" required autofocus>'}
            <p class="auth-error" role="alert" ${error ? '' : 'hidden'}>${esc(error)}</p>
            <p class="auth-message" role="status" ${message ? '' : 'hidden'}>${esc(message)}</p>
            <button class="primary auth-submit" type="submit">${step === 'email' ? 'Recevoir un code' : 'Se connecter'}</button>
            ${step === 'code' ? '<button class="ghost auth-back" type="button" data-auth-back>Changer d’adresse ou renvoyer un code</button>' : ''}
          </form>
          <p class="auth-foot">Accès réservé aux personnes invitées par Certif-IA.</p>
        </section>
      </main>`;
      const form = root.querySelector('form') as HTMLFormElement;
      const submit = form.querySelector('.auth-submit') as HTMLButtonElement;
      root.querySelector('[data-auth-back]')?.addEventListener('click', () => draw('email'));
      form.addEventListener('submit', async event => {
        event.preventDefault();
        submit.disabled = true;
        submit.setAttribute('aria-busy', 'true');
        try {
          if (step === 'email') {
            email = (form.elements.namedItem('email') as HTMLInputElement).value;
            await client.requestCode(email);
            draw('code');
          } else {
            const session = await client.verifyCode(email, (form.elements.namedItem('code') as HTMLInputElement).value);
            saveSession(store, session);
            resolve(session);
          }
        } catch (error) {
          draw(step, '', error instanceof AuthError ? error.message : 'Connexion impossible pour le moment.');
        }
      });
    };
    draw('email');
  });
}

export function renderBlockingState(root: HTMLElement, title: string, detail: string, action?: { label: string; run: () => void }): void {
  root.innerHTML = `<main class="auth-gate" aria-labelledby="auth-state-title"><section class="auth-card">
    <img class="auth-logo auth-logo-light" src="assets/agenda-logo-light.png" alt="Certif-IA">
    <img class="auth-logo auth-logo-dark" src="assets/agenda-logo-dark.png" alt="">
    <h1 id="auth-state-title">${esc(title)}</h1><p class="auth-lead">${esc(detail)}</p>
    ${action ? `<button class="primary auth-submit" type="button" data-auth-action>${esc(action.label)}</button>` : ''}
  </section></main>`;
  if (action) root.querySelector('[data-auth-action]')?.addEventListener('click', action.run);
}
