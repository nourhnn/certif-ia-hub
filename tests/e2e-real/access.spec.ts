import { expect, test, type Page } from '@playwright/test';

/**
 * Real-data mode with fictional accounts. Supabase Auth and the beta API are mocked here so the
 * browser behaviour can be verified: gate, server identity, role lock, isolation and sign-out.
 * Server-side policies are verified separately against the database.
 */
type Account = { email: string; token: string; userId: string; membership: { role: 'amo' } | { role: 'formateur'; trainerId: number } | null };
const accounts: Account[] = [
  { email: 'amo@example.test', token: 'tok-amo', userId: '00000000-0000-4000-8000-000000000001', membership: { role: 'amo' } },
  { email: 'alpha@example.test', token: 'tok-alpha', userId: '00000000-0000-4000-8000-000000000002', membership: { role: 'formateur', trainerId: 901 } },
  { email: 'beta@example.test', token: 'tok-beta', userId: '00000000-0000-4000-8000-000000000003', membership: { role: 'formateur', trainerId: 902 } },
  { email: 'outsider@example.test', token: 'tok-outsider', userId: '00000000-0000-4000-8000-000000000004', membership: null },
];
const profiles = [
  { id: 901, name: 'Alpha Fictif', preferredName: null, city: 'Toulouse', activity: 'Actif', skills: ['Copilot'], models: ['Claude'] },
  { id: 902, name: 'Beta Fictive', preferredName: null, city: null, activity: 'Actif', skills: [], models: [] },
];
const pending = { state: 'pending', lastSuccessAt: null };

async function mockBackend(page: Page, calls: string[] = []) {
  await page.route('https://beta-auth.test/auth/v1/**', async route => {
    const url = new URL(route.request().url());
    calls.push(url.pathname + url.search);
    const body = route.request().postDataJSON() as Record<string, string> | null;
    if (url.pathname === '/auth/v1/otp') return route.fulfill({ status: 200, json: {} });
    if (url.pathname === '/auth/v1/verify') {
      const account = accounts.find(item => item.email === body?.email);
      if (!account || body?.token !== '123456') return route.fulfill({ status: 403, json: { error: 'invalid' } });
      return route.fulfill({ status: 200, json: { access_token: account.token, refresh_token: 'r-' + account.token, expires_in: 3600, user: { id: account.userId, email: account.email } } });
    }
    if (url.pathname === '/auth/v1/token') {
      const account = accounts.find(item => 'r-' + item.token === body?.refresh_token);
      if (!account) return route.fulfill({ status: 400, json: {} });
      return route.fulfill({ status: 200, json: { access_token: account.token, refresh_token: 'r-' + account.token, expires_in: 3600, user: { id: account.userId, email: account.email } } });
    }
    if (url.pathname === '/auth/v1/logout') return route.fulfill({ status: 204, body: '' });
    return route.fulfill({ status: 404, json: {} });
  });
  await page.route('**/api/beta/**', async route => {
    const token = route.request().headers().authorization?.replace('Bearer ', '');
    const account = accounts.find(item => item.token === token);
    if (!account) return route.fulfill({ status: 401, json: { error: 'unauthorized' } });
    if (!account.membership) return route.fulfill({ status: 403, json: { error: 'forbidden' } });
    if (route.request().url().endsWith('/membership')) return route.fulfill({ status: 200, json: account.membership });
    const membership = account.membership;
    const visible = membership.role === 'amo' ? profiles : profiles.filter(profile => profile.id === membership.trainerId);
    return route.fulfill({ status: 200, json: {
      version: 1, generatedAt: '2026-12-10T03:00:00Z',
      sources: { hubspot: pending, notion: { state: 'ok', lastSuccessAt: '2026-12-08T17:00:00Z' }, drive: pending, 'google-calendar': pending, typeform: pending },
      trainers: visible,
      clients: membership.role === 'amo' ? [{ id: 'hs-company-1', name: 'CLIENT FICTIF' }] : [],
      formations: membership.role === 'amo' ? [{ id: 'hs-deal-10', clientId: 'hs-company-1', title: 'FORMATION FICTIVE', status: 'Sessions en attente (agenda)', sessionIds: [], location: '1 rue Test', hours: '9h - 17h', participants: 12, plannedTrainerId: 901, driveFolderLinked: true }] : [],
      sessions: [], assignments: [], proposals: [], deliverables: [], availability: [],
      contacts: membership.role === 'amo' ? [{ id: 'hs-contact-1', clientId: 'hs-company-1', name: 'Contact Fictif', role: 'Associé', email: 'contact@example.test', phone: '+33100000000', dealContact: true }, { id: 'hs-contact-2', clientId: 'hs-company-1', name: 'Second Fictif', role: null, email: null, phone: null, dealContact: false }] : undefined,
      documents: membership.role === 'amo' ? [{ id: 'drive-x', formationId: 'hs-deal-10', sessionId: null, kind: 'AUDIT', title: 'Audit fictif', mimeType: 'application/pdf', modifiedAt: null, trainerVisible: false }] : [],
    } });
  });
}

async function signIn(page: Page, email: string, code = '123456') {
  await page.goto('/');
  await page.getByLabel('Adresse e-mail').fill(email);
  await page.getByRole('button', { name: 'Recevoir un code' }).click();
  await page.getByLabel('Code à 6 chiffres').fill(code);
  await page.getByRole('button', { name: 'Se connecter' }).click();
}
const demoNames = /Laurent Morel|Sophie Bernard|Groupe Atlas|Studio Nova/;

test('an anonymous visitor only sees the sign-in gate, without any demo or real data', async ({ page }) => {
  await mockBackend(page);
  await page.goto('/#/interne/trainers');
  await expect(page.getByRole('heading', { name: 'Connexion' })).toBeVisible();
  await expect(page.locator('body')).not.toContainText(demoNames);
  await expect(page.locator('body')).not.toContainText('Alpha Fictif');
  await expect(page.locator('.sidebar')).toHaveCount(0);
});

test('a wrong code is refused with a neutral message', async ({ page }) => {
  await mockBackend(page);
  await signIn(page, 'alpha@example.test', '000000');
  await expect(page.getByRole('alert')).toHaveText('Code incorrect ou expiré.');
});

test('an account without active membership is blocked', async ({ page }) => {
  await mockBackend(page);
  await signIn(page, 'outsider@example.test');
  await expect(page.getByRole('heading', { name: 'Accès non activé' })).toBeVisible();
  await expect(page.locator('.sidebar')).toHaveCount(0);
});

test('the AMO sees the real directory, no demo data and no profile switch', async ({ page }) => {
  await mockBackend(page);
  await signIn(page, 'amo@example.test');
  await page.goto('/#/interne/trainers');
  await expect(page.locator('#main-content')).toContainText('Alpha Fictif');
  await expect(page.locator('#main-content')).toContainText('Beta Fictive');
  await expect(page.locator('body')).not.toContainText(demoNames);
  await expect(page.locator('.role-select, #mobile-role-switch:visible')).toHaveCount(0);
  await page.goto('/#/formateur/trainer-home');
  await expect(page).toHaveURL(/#\/interne\/home/);
});

test('a trainer is locked to their own space and cannot reach another profile, even by direct link', async ({ page }) => {
  await mockBackend(page);
  await signIn(page, 'alpha@example.test');
  await expect(page).toHaveURL(/#\/formateur\/trainer-home/);
  await page.goto('/#/interne/trainer-detail/902');
  await expect(page).toHaveURL(/#\/formateur\/trainer-home/);
  await expect(page.locator('body')).not.toContainText('Beta Fictive');
  const knownProfiles = await page.evaluate<number[]>('trainers.map(t=>t.id)');
  expect(knownProfiles).toEqual([901]);
});

test('sign-out purges credentials and real data, then shows the gate again', async ({ page }) => {
  const calls: string[] = [];
  await mockBackend(page, calls);
  await signIn(page, 'beta@example.test');
  await expect(page).toHaveURL(/#\/formateur\/trainer-home/);
  expect(await page.evaluate(() => Object.keys(localStorage).some(key => key === 'certifia-hub-auth'))).toBe(true);
  await page.evaluate('hubSignOut()');
  await expect(page.getByRole('heading', { name: 'Connexion' })).toBeVisible();
  const remaining = await page.evaluate(() => Object.keys(localStorage).filter(key => key.startsWith('certifia-hub-auth') || key.startsWith('certifia-hub-real')));
  expect(remaining).toEqual([]);
  expect(calls.some(call => call.startsWith('/auth/v1/logout'))).toBe(true);
});

test('an expired access token is refreshed without asking for a new code', async ({ page }) => {
  await mockBackend(page);
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('certifia-hub-auth', JSON.stringify({
    accessToken: 'stale', refreshToken: 'r-tok-alpha', expiresAt: Date.now() - 1000, userId: '00000000-0000-4000-8000-000000000002', email: 'alpha@example.test',
  })));
  await page.reload();
  await expect(page).toHaveURL(/#\/formateur\/trainer-home/);
});

test('a revoked session returns to the gate with an explanation', async ({ page }) => {
  await mockBackend(page);
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('certifia-hub-auth', JSON.stringify({
    accessToken: 'revoked', refreshToken: 'r-revoked', expiresAt: Date.now() + 3600_000, userId: '00000000-0000-4000-8000-000000000009', email: 'gone@example.test',
  })));
  await page.reload();
  await expect(page.getByText('Votre session n’est plus valide. Reconnectez-vous.')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('certifia-hub-auth'))).toBeNull();
});

test('the AMO finds the real client and formation; a trainer without assignment does not', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await mockBackend(page);
  await signIn(page, 'amo@example.test');
  await page.goto('/#/interne/clients');
  await expect(page.locator('#main-content')).toContainText('CLIENT FICTIF');
  await page.goto('/#/interne/client-detail/hs-company-1');
  await expect(page.locator('#main-content')).toContainText('FORMATION FICTIVE');
  await page.getByRole('button', { name: 'Interlocuteurs' }).or(page.getByRole('tab', { name: 'Interlocuteurs' })).first().click();
  await expect(page.locator('#main-content')).toContainText('Contact Fictif');
  await expect(page.locator('#main-content a[href="mailto:contact@example.test"]')).toHaveCount(2);
  await expect(page.locator('.reference-contact-links a[href="tel:+33100000000"]')).toHaveText('+33 1 00 00 00 00');
  await expect(page.getByRole('link', { name: /Appel/ })).toHaveAttribute('href', 'tel:+33100000000');
  await expect(page.locator('#main-content')).toContainText('Contact de la transaction');
  await expect(page.locator('#main-content')).toContainText('Second Fictif');
  await page.goto('/#/interne/formations');
  await expect(page.locator('#main-content')).toContainText('FORMATION FICTIVE');
  await page.goto('/#/interne/formation-detail/hs-deal-10');
  await expect(page.locator('#main-content')).toContainText('FORMATION FICTIVE');
  for (const route of ['home', 'planning', 'staffing', 'documents', 'reporting', 'scoping-calls', 'trainers']) {
    await page.goto('/#/interne/' + route);
    await expect(page.locator('#main-content')).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test('a trainer without assignment receives no client, formation or document', async ({ page }) => {
  await mockBackend(page);
  await signIn(page, 'alpha@example.test');
  await expect(page).toHaveURL(/#\/formateur\/trainer-home/);
  expect(await page.evaluate<number>('clients.length + formations.length')).toBe(0);
  await expect(page.locator('body')).not.toContainText('CLIENT FICTIF');
});

test('the AMO downloads a Drive document through the authorized route', async ({ page }) => {
  await mockBackend(page);
  let authorization = '';
  await page.route('**/api/beta/document?*', async route => {
    authorization = route.request().headers().authorization ?? '';
    await route.fulfill({ status: 200, body: '%PDF-fictif', headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': "attachment; filename=\"Audit fictif.pdf\"; filename*=UTF-8''Audit%20fictif.pdf", 'Cache-Control': 'private, no-store' } });
  });
  await signIn(page, 'amo@example.test');
  await page.goto('/#/interne/client-detail/hs-company-1');
  await page.getByRole('button', { name: 'Documents' }).first().click();
  await expect(page.locator('#main-content')).toContainText('Audit fictif');
  await expect(page.locator('#main-content')).toContainText('Réservé AMO');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: /Audit fictif/ }).click();
  expect((await download).suggestedFilename()).toMatch(/^Audit[ _]fictif\.pdf$/);
  expect(authorization).toBe('Bearer tok-amo');
});
