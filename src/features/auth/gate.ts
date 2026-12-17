import { escapeHtml as esc } from '../../utils/html';
import { AuthError, type AuthClient, type AuthSession } from './auth-client';
import { saveSession, type KeyValueStore } from './session-store';

/** Length of the e-mail code sent by the beta's Supabase project (Auth › Email OTP length). */
export const CODE_LENGTH = 8;

const codeCells = (): string => Array.from({ length: CODE_LENGTH }, (_, index) =>
  `<input class="auth-digit" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="${CODE_LENGTH}" ${index === 0 ? 'autocomplete="one-time-code" autofocus' : 'autocomplete="off"'} aria-label="Chiffre ${index + 1} sur ${CODE_LENGTH}" data-digit="${index}">`).join('');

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
        <section class="auth-card">
          <img class="auth-logo auth-logo-light" src="assets/agenda-logo-light.png" alt="Certif-ia">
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
              : `<fieldset class="auth-code-group"><legend>Code à ${CODE_LENGTH} chiffres</legend><div class="auth-digits" role="group" aria-label="Code à ${CODE_LENGTH} chiffres">${codeCells()}</div><input type="hidden" name="code"></fieldset>`}
            <p class="auth-error" role="alert" ${error ? '' : 'hidden'}>${esc(error)}</p>
            <p class="auth-message" role="status" ${message ? '' : 'hidden'}>${esc(message)}</p>
            <button class="primary auth-submit" type="submit">${step === 'email' ? 'Recevoir un code' : 'Se connecter'}</button>
            ${step === 'code' ? '<button class="ghost auth-back" type="button" data-auth-back>Changer d’adresse ou renvoyer un code</button>' : ''}
          </form>
          <p class="auth-foot">Accès réservé aux personnes invitées par Certif-ia.</p>
        </section>
      </main>`;
      const form = root.querySelector('form') as HTMLFormElement;
      const submit = form.querySelector('.auth-submit') as HTMLButtonElement;
      root.querySelector('[data-auth-back]')?.addEventListener('click', () => draw('email'));
      if (step === 'code') wireCodeCells(form, () => { if (!submit.disabled) form.requestSubmit(); });
      if (error && step === 'code') form.querySelector('.auth-digits')?.classList.add('has-error');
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
    <img class="auth-logo auth-logo-light" src="assets/agenda-logo-light.png" alt="Certif-ia">
    <img class="auth-logo auth-logo-dark" src="assets/agenda-logo-dark.png" alt="">
    <h1 id="auth-state-title">${esc(title)}</h1><p class="auth-lead">${esc(detail)}</p>
    ${action ? `<button class="primary auth-submit" type="button" data-auth-action>${esc(action.label)}</button>` : ''}
  </section></main>`;
  if (action) root.querySelector('[data-auth-action]')?.addEventListener('click', action.run);
}
