import { escapeHtml as esc } from '../../utils/html';
import { AuthError, type AuthClient, type AuthSession } from './auth-client';
import { saveSession, type KeyValueStore } from './session-store';

/** Length of the e-mail code sent by the beta's Supabase project (Auth › Email OTP length). */
export const CODE_LENGTH = 8;

const codeCells = (): string => Array.from({ length: CODE_LENGTH }, (_, index) =>
  `<input class="auth-digit" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="${CODE_LENGTH}" ${index === 0 ? 'autocomplete="one-time-code" autofocus' : 'autocomplete="off"'} aria-label="Chiffre ${index + 1} sur ${CODE_LENGTH}" data-digit="${index}">`).join('');

/** Brand panel shown beside the form on wide screens; hidden on phones, where the form stands alone. */
const authAside = (): string => `<aside class="auth-aside" aria-hidden="true">
  <img class="auth-aside-logo" src="assets/agenda-logo-dark.png" alt="">
  <div class="auth-aside-copy">
    <p class="auth-aside-kicker">Hub · Bêta privée</p>
    <p class="auth-aside-title">Toutes vos formations, au même endroit.</p>
    <ul class="auth-aside-list">
      <li><span>${icon('calendar')}</span>Vos missions, vos dates et vos lieux</li>
      <li><span>${icon('docs')}</span>Les documents et cadrages de chaque client</li>
      <li><span>${icon('check')}</span>Vos disponibilités, partagées en un geste</li>
    </ul>
  </div>
  <p class="auth-aside-foot">Certif-ia · Formation professionnelle à l’intelligence artificielle</p>
</aside>`;

const icons: Record<string, string> = {
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  docs: '<path d="M3 6a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M7 13h10M7 17h7"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  back: '<path d="m14 6-6 6 6 6"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
};
function icon(name: string, size = 18): string {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] ?? ''}</svg>`;
}

/** One box per digit: typing moves forward, Backspace moves back, a pasted or autofilled code fills every box. */
function wireCodeCells(form: HTMLFormElement, onComplete: () => void): void {
  const cells = [...form.querySelectorAll<HTMLInputElement>('.auth-digit')];
  const hidden = form.elements.namedItem('code') as HTMLInputElement;
  const sync = () => {
    hidden.value = cells.map(cell => cell.value).join('');
    cells.forEach(cell => cell.classList.toggle('is-filled', cell.value !== ''));
    if (hidden.value.length === CODE_LENGTH) onComplete();
  };
  const spread = (from: number, digits: string) => {
    digits.slice(0, CODE_LENGTH - from).split('').forEach((digit, offset) => { cells[from + offset].value = digit; });
    cells[Math.min(from + digits.length, CODE_LENGTH - 1)].focus();
  };
  cells.forEach((cell, index) => {
    cell.addEventListener('input', () => {
      const digits = cell.value.replace(/\D/g, '');
      cell.value = '';
      if (digits) spread(index, digits);
      sync();
    });
    cell.addEventListener('keydown', event => {
      if (event.key === 'Backspace' && !cell.value && index > 0) { event.preventDefault(); cells[index - 1].value = ''; cells[index - 1].focus(); sync(); }
      else if (event.key === 'ArrowLeft' && index > 0) { event.preventDefault(); cells[index - 1].focus(); }
      else if (event.key === 'ArrowRight' && index < CODE_LENGTH - 1) { event.preventDefault(); cells[index + 1].focus(); }
    });
    cell.addEventListener('paste', event => {
      const digits = (event.clipboardData?.getData('text') ?? '').replace(/\D/g, '');
      if (!digits) return;
      event.preventDefault();
      spread(index, digits);
      sync();
    });
    cell.addEventListener('focus', () => cell.select());
  });
}

/**
 * Sign-in screen for the real-data beta. Two steps: e-mail, then the code received.
 * The same neutral message is shown whether or not the address is invited.
 */
export function renderGate(root: HTMLElement, client: AuthClient, store: KeyValueStore, notice = ''): Promise<AuthSession> {
  return new Promise(resolve => {
    let email = '';
    const draw = (step: 'email' | 'code', message = '', error = '') => {
      root.innerHTML = `<main class="auth-gate" aria-labelledby="auth-title">
        ${authAside()}
        <div class="auth-stage">
        <section class="auth-card auth-step-${step}">
          <img class="auth-logo auth-logo-light" src="assets/agenda-logo-light.png" alt="Certif-ia">
          <img class="auth-logo auth-logo-dark" src="assets/agenda-logo-dark.png" alt="">
          <p class="auth-eyebrow">${step === 'email' ? 'Hub · Bêta privée' : `${icon('mail', 14)}Code envoyé`}</p>
          <h1 id="auth-title">${step === 'email' ? 'Connexion' : 'Saisissez votre code'}</h1>
          <p class="auth-lead">${step === 'email'
            ? 'Indiquez l’adresse e-mail sur laquelle vous avez reçu votre invitation.'
            : `Si cette adresse est invitée, un code vient d’être envoyé à <strong>${esc(email)}</strong>. Il est valable quelques minutes.`}</p>
          ${notice && step === 'email' ? `<p class="auth-notice" role="status">${esc(notice)}</p>` : ''}
          <form class="auth-form" novalidate>
            ${step === 'email'
              ? `<label for="auth-email">Adresse e-mail</label><div class="auth-input">${icon('mail')}<input class="field" id="auth-email" name="email" type="email" autocomplete="email" inputmode="email" placeholder="prenom@exemple.fr" spellcheck="false" autocapitalize="off" value="${esc(email)}" required autofocus></div>`
              : `<fieldset class="auth-code-group"><legend>Code à ${CODE_LENGTH} chiffres</legend><div class="auth-digits" role="group" aria-label="Code à ${CODE_LENGTH} chiffres">${codeCells()}</div><input type="hidden" name="code"></fieldset>`}
            <p class="auth-error" role="alert" ${error ? '' : 'hidden'}>${esc(error)}</p>
            <p class="auth-message" role="status" ${message ? '' : 'hidden'}>${esc(message)}</p>
            <button class="primary auth-submit" type="submit">${step === 'email' ? 'Recevoir un code' : 'Se connecter'}</button>
            <p class="auth-status sr-only" role="status" aria-live="polite"></p>
            ${step === 'code' ? `<button class="ghost auth-back" type="button" data-auth-back>${icon('back', 16)}Changer d’adresse ou renvoyer un code</button>` : ''}
          </form>
          <p class="auth-foot">${icon('lock', 14)}Accès réservé aux personnes invitées par Certif-ia.</p>
        </section>
        </div>
      </main>`;
      const form = root.querySelector('form') as HTMLFormElement;
      const submit = form.querySelector('.auth-submit') as HTMLButtonElement;
      root.querySelector('[data-auth-back]')?.addEventListener('click', () => draw('email'));
      if (step === 'code') wireCodeCells(form, () => { if (!submit.disabled) form.requestSubmit(); });
      if (error && step === 'code') form.querySelector('.auth-digits')?.classList.add('has-error');
      const status = form.querySelector('.auth-status') as HTMLElement;
      /** Visible progress while the request runs: spinner in the button, a wave on the code boxes, a spoken status. */
      const busy = (label: string, state: 'loading' | 'success' = 'loading') => {
        form.classList.add('is-loading');
        form.classList.toggle('is-success', state === 'success');
        form.querySelectorAll<HTMLInputElement>('.auth-digit, .auth-input .field').forEach(input => { input.readOnly = true; });
        submit.innerHTML = `<span class="auth-spinner" aria-hidden="true">${state === 'success' ? icon('check', 18) : ''}</span><span>${esc(label)}</span>`;
        status.textContent = label;
        (document.activeElement as HTMLElement | null)?.blur();
      };
      form.addEventListener('submit', async event => {
        event.preventDefault();
        submit.disabled = true;
        submit.setAttribute('aria-busy', 'true');
        try {
          if (step === 'email') {
            email = (form.elements.namedItem('email') as HTMLInputElement).value;
            busy('Envoi du code…');
            await client.requestCode(email);
            draw('code');
          } else {
            busy('Vérification du code…');
            const session = await client.verifyCode(email, (form.elements.namedItem('code') as HTMLInputElement).value);
            saveSession(store, session);
            // The Hub still loads the profile and the data: keep the screen alive until it replaces this gate.
            busy('Connecté · ouverture du Hub…', 'success');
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
  root.innerHTML = `<main class="auth-gate" aria-labelledby="auth-state-title">${authAside()}<div class="auth-stage"><section class="auth-card">
    <img class="auth-logo auth-logo-light" src="assets/agenda-logo-light.png" alt="Certif-ia">
    <img class="auth-logo auth-logo-dark" src="assets/agenda-logo-dark.png" alt="">
    <h1 id="auth-state-title">${esc(title)}</h1><p class="auth-lead">${esc(detail)}</p>
    ${action ? `<button class="primary auth-submit" type="button" data-auth-action>${esc(action.label)}</button>` : ''}
  </section></div></main>`;
  if (action) root.querySelector('[data-auth-action]')?.addEventListener('click', action.run);
}
