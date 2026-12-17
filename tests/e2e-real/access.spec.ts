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
const DELIVERABLE = 'D-00000000-0000-4000-8000-000000000d01';
let deliverableStatus = 'À fournir';

async function mockBackend(page: Page, calls: string[] = []) {
  await page.route('https://beta-auth.test/auth/v1/**', async route => {
    const url = new URL(route.request().url());
    calls.push(url.pathname + url.search);
    const body = route.request().postDataJSON() as Record<string, string> | null;
    if (url.pathname === '/auth/v1/otp') return route.fulfill({ status: 200, json: {} });
    if (url.pathname === '/auth/v1/verify') {
      const account = accounts.find(item => item.email === body?.email);
      if (!account || body?.token !== '12345678') return route.fulfill({ status: 403, json: { error: 'invalid' } });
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
    if (route.request().url().endsWith('/sync')) {
      const body = JSON.parse(route.request().postData() || '{}');
      calls.push('SYNC ' + body.action + ' ' + JSON.stringify(body));
      if (account.membership.role !== 'amo') return route.fulfill({ status: 403, json: { error: 'Réservé aux AMO.' } });
      if (body.action === 'propose-links') return route.fulfill({ status: 200, json: {
        since: '2026-11-01',
        deals: [
          { dealId: '1', dealName: 'ACME', companyName: 'ACME Conseil', date: '2026-11-24', trainerLabel: 'Alpha Fictif', multipleTrainers: false, title: null,
            folderCandidates: [{ id: 'folder-acme-0001', name: 'Acme', score: 1 }], suggestedFolderId: 'folder-acme-0001', folderAlreadyLinked: false,
            suggestedTrainerId: 901, trainerAlreadyLinked: false,
            events: [{ id: 'e1', date: '2026-12-08', summary: 'ACME', score: 1, guests: [{ email: 'alpha@perso.test', trainerId: null }] }] },
          { dealId: '2', dealName: 'Beta Inconnu', companyName: null, date: '2026-12-01', trainerLabel: null, multipleTrainers: false, title: null,
            folderCandidates: [], suggestedFolderId: null, folderAlreadyLinked: false, suggestedTrainerId: null, trainerAlreadyLinked: false, events: [] },
        ],
        folders: [{ id: 'folder-acme-0001', name: 'Acme' }, { id: 'folder-orph-0001', name: 'Orphelin' }],
        trainers: [{ id: 901, name: 'Alpha Fictif' }],
        foldersWithoutDeal: ['Orphelin'],
      } });
      if (body.action === 'link-evaluation') return route.fulfill({ status: 200, json: { linked: true } });
      if (body.action === 'apply-link') return route.fulfill({ status: 200, json: { runId: 1, status: 'succeeded', counts: { dealId: body.dealId, steps: { drive: body.folderId ? { documents: 3 } : { skipped: 'x' }, calendar: body.eventIds.length ? { sessions: 1 } : { skipped: 'x' } } } } });
    }
    if (route.request().url().endsWith('/scoping')) {
      calls.push('SCOPING ' + route.request().postData());
      return route.fulfill({ status: 200, json: { status: 'done' } });
    }
    if (route.request().url().includes('/client-notes')) {
      return account.membership.role === 'amo'
        ? route.fulfill({ status: 200, json: { notes: [{ id: '1', at: '2026-12-01T10:00:00Z', text: 'Note fictive\nsur deux lignes' }] } })
        : route.fulfill({ status: 403, json: { error: 'Réservé aux AMO.' } });
    }
    const membership = account.membership;
    const visible = membership.role === 'amo' ? profiles : profiles.filter(profile => profile.id === membership.trainerId);
    // Mirrors RLS: the AMO sees everything, trainer 901 is assigned to session 501, trainer 902 to nothing.
    const sees = membership.role === 'amo' || membership.trainerId === 901;
    return route.fulfill({ status: 200, json: {
      version: 1, generatedAt: '2026-12-10T03:00:00Z',
      sources: { hubspot: pending, notion: { state: 'ok', lastSuccessAt: '2026-12-08T17:00:00Z' }, drive: pending, 'google-calendar': pending, typeform: pending },
      trainers: visible.map(profile => ({ ...profile,
        professional: profile.id === 901 ? { career: 'Parcours fictif de data analyst.', education: 'Licence fictive.', expertise: 'SQL fictif.', achievements: 'Coach IA fictif.', linkedin: 'https://www.linkedin.com/in/fictif/', verticals: ['IA généraliste'] } : null,
        // Mirrors RLS: staffing data reaches the AMO only, never the trainer, even for their own profile.
        staffing: membership.role === 'amo' && profile.id === 901 ? { statusQ1: 'N°10', email: 'alpha@perso.test', phone: '06 00 00 00 00', dailyRateTtc: 1000, provenance: 'Reco', notes: 'Repère fictif', decision: 'Décision fictive', toConfirm: null, historicRank: 'N°10', historicMissions: 4, historicNote: 8.5 } : null,
      })),
      clients: sees ? [{ id: 'hs-company-1', name: 'CLIENT FICTIF' }] : [],
      formations: sees ? [{ id: 'hs-deal-10', clientId: 'hs-company-1', title: 'FORMATION FICTIVE', status: 'Sessions en attente (agenda)', sessionIds: [], location: '1 rue Test, 31000 Toulouse', hours: '9h - 17h', participants: 12, plannedTrainerId: 901, driveFolderLinked: true }] : [],
      sessions: !sees ? [] : [{ id: 501, formationId: 'hs-deal-10', date: '2027-01-05', start: '09:30', end: '17:30', city: null, address: '1 rue Test', people: null, required: 1, status: 'Planifiée', topic: null },
        { id: 502, formationId: 'hs-deal-10', date: '2026-12-08', start: '09:30', end: '17:30', city: null, address: '1 rue Test', people: null, required: 1, status: 'Planifiée', topic: null }],
      assignments: sees ? [{ id: 'A1', sessionId: 501, trainerId: 901, status: 'Confirmée' }, { id: 'A2', sessionId: 502, trainerId: 901, status: 'Confirmée' }] : [],
      // Mirrors RLS: evaluations reach the AMO only.
      evaluations: membership.role === 'amo' ? [
        { id: 'tf-f1-r1', kind: 'nps', submittedAt: '2026-12-08T17:00:00Z', clientLabel: 'Client fictif', clientId: 'hs-company-1', sessionId: 502, match: 'auto', recommendation: 9, rating5: null, comments: {} },
        { id: 'tf-f2-r2', kind: 'fin-de-formation', submittedAt: '2026-12-08T17:05:00Z', clientLabel: 'Client fictif', clientId: 'hs-company-1', sessionId: 502, match: 'auto', recommendation: null, rating5: 4, comments: { learned: 'Remarque anonyme' } },
        { id: 'tf-f2-r3', kind: 'fin-de-formation', submittedAt: '2026-12-09T09:00:00Z', clientLabel: 'Client fictif', clientId: 'hs-company-1', sessionId: null, match: 'ambiguous', recommendation: null, rating5: 5, comments: {} },
        { id: 'tf-f2-r4', kind: 'fin-de-formation', submittedAt: '2026-12-09T10:00:00Z', clientLabel: 'Inconnu SA', clientId: null, sessionId: null, match: 'unknown-client', recommendation: null, rating5: 5, comments: {} },
      ] : undefined,
      proposals: [],
      deliverables: sees ? [{ id: DELIVERABLE, formationId: 'hs-deal-10', sessionId: 501, trainerId: 901, kind: 'PROGRAMME', title: 'Programme fictif', status: deliverableStatus, dueDate: '2026-12-29', versions: deliverableStatus === 'À fournir' ? [] : [{ id: '00000000-0000-4000-8000-0000000000e1', number: 1, filename: 'programme.pdf', mimeType: 'application/pdf', status: deliverableStatus, submittedAt: '2026-12-10T05:00:00Z', comment: null, note: null }] }] : [],
      availability: [],
      clientProfiles: membership.role === 'amo' ? [{ clientId: 'hs-company-1', domain: 'exemple.test', website: 'https://exemple.test/', linkedin: null, industry: 'MANAGEMENT_CONSULTING', companyType: null, foundedYear: 2004, description: 'Cabinet fictif.', employeesCompany: 26, employeesDeclared: 36, address: '1 rue Fictive', postalCode: '31000', city: 'Toulouse', region: 'Occitanie', country: 'France', owner: 'AMO Fictif', lastActivityAt: '2026-12-10T10:36:45Z', lastContactedAt: null, hubspotUrl: 'https://app.hubspot.com/contacts/1/record/0-2/1' }] : undefined,
      contacts: membership.role === 'amo' ? [{ id: 'hs-contact-1', clientId: 'hs-company-1', name: 'Contact Fictif', role: 'Associé', email: 'contact@example.test', phone: '+33100000000', dealContact: true }, { id: 'hs-contact-2', clientId: 'hs-company-1', name: 'Second Fictif', role: null, email: null, phone: null, dealContact: false }] : undefined,
      documents: membership.role === 'amo' ? [{ id: 'drive-x', formationId: 'hs-deal-10', sessionId: null, kind: 'AUDIT', title: 'Audit fictif', mimeType: 'application/pdf', modifiedAt: null, trainerVisible: false }, { id: 'drive-model', formationId: 'hs-deal-10', sessionId: null, kind: 'AUTRE', title: 'Programme (pré-rempli).html', mimeType: 'text/html', modifiedAt: null, trainerVisible: false }] : [],
    } });
  });
}

async function signIn(page: Page, email: string, code = '12345678') {
  await page.goto('/');
  await page.getByLabel('Adresse e-mail').fill(email);
  await page.getByRole('button', { name: 'Recevoir un code' }).click();
  await page.getByLabel('Chiffre 1 sur 8').fill(code);
}
const demoNames = /Laurent Morel|Sophie Bernard|Groupe Atlas|Studio Nova/;

test('a brand welcome greets the trainer after sign-in, then fades out over the Hub', async ({ page }) => {
  await mockBackend(page);
  await signIn(page, 'alpha@example.test');
  const welcome = page.locator('.hub-welcome');
  await expect(welcome).toBeVisible();
  await expect(welcome.locator('.hub-welcome-greeting')).toContainText('Bonjour Alpha');
  if (process.env.WELCOME_SHOTS) for (const [index, wait] of [[1, 250], [2, 300], [3, 300], [4, 350], [5, 450], [6, 600]] as const) {
    await page.waitForTimeout(wait);
    await page.screenshot({ path: `/home/claude/shots/welcome-${test.info().project.name}-${index}.png` });
  }
  await expect(welcome).toHaveCount(0, { timeout: 5000 });
});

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
  await signIn(page, 'alpha@example.test', '00000000');
  await expect(page.getByRole('alert')).toHaveText('Code incorrect ou expiré.');
});

test('the code is typed one digit per box, with Backspace going back and auto-submit on the last digit', async ({ page }) => {
  await mockBackend(page);
  await page.goto('/');
  await page.getByLabel('Adresse e-mail').fill('alpha@example.test');
  await page.getByRole('button', { name: 'Recevoir un code' }).click();
  await expect(page.locator('.auth-digit')).toHaveCount(8);
  await page.getByLabel('Chiffre 1 sur 8').click();
  await page.keyboard.type('1239');
  await expect(page.getByLabel('Chiffre 5 sur 8')).toBeFocused();
  await page.keyboard.press('Backspace');
  await expect(page.getByLabel('Chiffre 4 sur 8')).toHaveValue('');
  await expect(page.getByLabel('Chiffre 4 sur 8')).toBeFocused();
  await page.keyboard.type('45678');
  await expect(page.getByRole('heading', { name: 'Connexion' })).toHaveCount(0);
  await expect(page.locator('.auth-gate')).toHaveCount(0);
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
  await expect(page.locator('#main-content a[href="mailto:contact@example.test"]')).toHaveCount(1);
  await expect(page.locator('.reference-contact-links a[href="tel:+33100000000"]')).toHaveText('+33 1 00 00 00 00');
  await page.getByRole('button', { name: /^Appel/ }).click();
  await expect(page.getByRole('dialog', { name: 'Contacter' }).locator('a[href="tel:+33100000000"]')).toBeVisible();
  await page.evaluate('closeModal()');
  await page.getByRole('button', { name: /^E-mail/ }).click();
  await expect(page.getByRole('link', { name: /Écrire dans Gmail/ })).toHaveAttribute('href', /mail\.google\.com\/mail\/\?view=cm&fs=1&to=contact%40example\.test/);
  await page.evaluate('closeModal()');
  await page.getByRole('button', { name: 'Interlocuteurs' }).or(page.getByRole('tab', { name: 'Interlocuteurs' })).first().click();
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
  await signIn(page, 'beta@example.test');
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

test('the assigned trainer deposits a deliverable through a signed upload, then sees it in review', async ({ page }) => {
  deliverableStatus = 'À fournir';
  await mockBackend(page);
  const calls: string[] = [];
  await page.route('**/api/beta/deliverables', async route => {
    const body = route.request().postDataJSON() as Record<string, unknown>;
    calls.push(String(body.action));
    if (body.action === 'request-upload') return route.fulfill({ status: 200, json: { path: 'deliverables/' + DELIVERABLE + '/00000000-0000-4000-8000-0000000000e1', uploadUrl: 'https://beta-auth.test/storage/v1/object/upload/sign/fictif' } });
    deliverableStatus = 'En vérification';
    return route.fulfill({ status: 200, json: { number: 1, status: 'En vérification' } });
  });
  await page.route('https://beta-auth.test/storage/v1/**', async route => { calls.push('PUT ' + route.request().method()); await route.fulfill({ status: 200, json: { Key: 'ok' } }); });
  await signIn(page, 'alpha@example.test');
  await expect(page).toHaveURL(/#\/formateur\/trainer-home/);
  await page.waitForSelector('html[data-hub-ready=true]', { state: 'attached' });
  await page.evaluate(`openModal('upload','${DELIVERABLE}')`);
  await page.locator('#upload-file').setInputFiles({ name: 'programme.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-fictif') });
  await page.locator('#upload-submit').click();
  await expect(page.getByRole('status').filter({ hasText: 'Livrable envoyé' })).toBeVisible();
  expect(calls).toEqual(['request-upload', 'PUT PUT', 'confirm-upload']);
  expect(await page.evaluate(`db.deliverables.find(d => d.id === '${DELIVERABLE}').status`)).toBe('En vérification');
});

test('the AMO must give a reason to refuse and sees the server answer', async ({ page }) => {
  deliverableStatus = 'En vérification';
  await mockBackend(page);
  const decisions: Record<string, unknown>[] = [];
  await page.route('**/api/beta/deliverables', async route => {
    const body = route.request().postDataJSON() as Record<string, unknown>;
    decisions.push(body);
    if (!body.comment) return route.fulfill({ status: 422, json: { error: 'Indiquez le motif du refus.' } });
    deliverableStatus = 'Refusé';
    return route.fulfill({ status: 200, json: { status: 'Refusé' } });
  });
  await signIn(page, 'amo@example.test');
  await page.goto('/#/interne/documents');
  await page.waitForSelector('html[data-hub-ready=true]', { state: 'attached' });
  await page.evaluate(`openModal('document-preview','${DELIVERABLE}')`);
  await expect(page.getByText('Motif du refus (obligatoire pour refuser)')).toBeVisible();
  await page.getByRole('button', { name: 'Refuser' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Indiquez le motif du refus.' })).toBeVisible();
  await page.locator('#review-comment').fill('Ajouter le déroulé de la journée');
  await page.getByRole('button', { name: 'Refuser' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Livrable refusé' })).toBeVisible();
  expect(decisions.map(item => item.comment ?? '')).toEqual(['', 'Ajouter le déroulé de la journée']);
});

test('real mode shows no demo wording on the main AMO and trainer screens', async ({ page }) => {
  deliverableStatus = 'À fournir';
  await mockBackend(page);
  await signIn(page, 'amo@example.test');
  for (const route of ['home', 'trainers', 'staffing', 'documents', 'reporting', 'scoping-calls', 'formations', 'clients', 'planning']) {
    await page.goto('/#/interne/' + route);
    await page.waitForTimeout(150);
    await expect(page.locator('#app')).not.toContainText(/\(démo\)|données fictives|démonstration|Profil de démonstration/i);
  }
});

test('a user action that is not saved on the server is announced', async ({ page }) => {
  await mockBackend(page);
  await signIn(page, 'amo@example.test');
  await page.waitForSelector('html[data-hub-ready=true]', { state: 'attached' });
  await page.locator('body').click();
  await page.evaluate('save()');
  await expect(page.getByRole('status').filter({ hasText: 'Non enregistré' })).toBeVisible();
});

test('the AMO client sheet shows the HubSpot profile, both headcounts and live notes', async ({ page }) => {
  await mockBackend(page);
  await signIn(page, 'amo@example.test');
  await page.goto('/#/interne/client-detail/hs-company-1');
  await expect(page.locator('#main-content')).toContainText('Conseil en management · Toulouse');
  await page.getByRole('button', { name: 'Entreprise' }).or(page.getByRole('tab', { name: 'Entreprise' })).first().click();
  const sheet = page.locator('#main-content');
  await expect(sheet).toContainText('26 fiche entreprise');
  await expect(sheet).toContainText('36 déclarés dans la transaction');
  await expect(sheet).toContainText('1 rue Fictive, 31000 Toulouse');
  await expect(sheet).toContainText('AMO Fictif');
  await expect(sheet.locator('.client-fact-missing').first()).toHaveText('Non renseigné');
  await expect(page.getByRole('link', { name: 'Ouvrir dans HubSpot ↗' })).toHaveAttribute('href', 'https://app.hubspot.com/contacts/1/record/0-2/1');
  await page.getByRole('button', { name: 'Notes' }).or(page.getByRole('tab', { name: 'Notes' })).first().click();
  await expect(sheet.locator('.client-note-text')).toHaveText('Note fictive\nsur deux lignes');
});

test('the formation sheet shows place and participants, and keeps templates out of deliverables', async ({ page }) => {
  await mockBackend(page);
  await signIn(page, 'amo@example.test');
  await page.goto('/#/interne/formation-detail/hs-deal-10');
  const main = page.locator('#main-content');
  await expect(main).toContainText('FORMATION FICTIVE · Toulouse');
  await expect(main).toContainText('09:30–17:30 · 1 rue Test, Toulouse · 12 participants');
  await expect(main).toContainText('Ressources transmises au formateur');
  await expect(main).not.toContainText('null');
  await expect(main).not.toContainText('Intégration à venir');
});

test('the AMO records a scoping call held outside the Hub with its real date', async ({ page }) => {
  const calls: string[] = [];
  await mockBackend(page, calls);
  await signIn(page, 'amo@example.test');
  await page.goto('/#/interne/scoping-calls');
  await page.locator('.scope-items [onclick*="scopingSelect"]').first().click();
  await page.getByRole('button', { name: 'Call déjà réalisé hors Hub' }).first().click();
  const date = page.getByLabel('Date du call');
  await expect(date).toHaveAttribute('max', /^\d{4}-\d{2}-\d{2}$/);
  await date.fill('2026-12-01');
  await page.getByRole('button', { name: 'Marquer réalisé' }).click();
  await expect.poll(() => calls.find(call => call.startsWith('SCOPING'))).toContain('"doneOn":"2026-12-01"');
  expect(calls.find(call => call.startsWith('SCOPING'))).toContain('"formationId":"hs-deal-10"');
});

test('the AMO validates the proposed links before anything is imported', async ({ page }) => {
  const calls: string[] = [];
  await mockBackend(page, calls);
  await signIn(page, 'amo@example.test');
  await page.goto('/#/interne/linking');
  await page.getByRole('button', { name: 'Calculer les propositions' }).click();
  await expect(page.getByRole('button', { name: /À vérifier/ })).toContainText('1');
  await page.getByRole('button', { name: /Toutes/ }).click();
  const acme = page.locator('.linking-row[data-deal="1"]');
  await expect(acme.locator('select').first()).toHaveValue('folder-acme-0001');
  await expect(acme).not.toContainText('Sera relié au formateur choisi');
  expect(calls.filter(call => call.startsWith('SYNC apply-link'))).toHaveLength(0);
  await page.getByRole('button', { name: 'Valider et importer' }).click();
  await expect(page.getByText('Import terminé.')).toBeVisible();
  const applied = calls.filter(call => call.startsWith('SYNC apply-link'));
  expect(applied).toHaveLength(2);
  expect(applied[0]).toContain('"folderId":"folder-acme-0001"');
  expect(applied[0]).toContain('"eventIds":["e1"]');
  expect(applied[0]).toContain('"guestEmails":[]');
  expect(applied[1]).toContain('"folderId":null');
  await expect(acme).toContainText('3 document(s) Drive · 1 session(s)');
  await expect(page.locator('.linking-orphans').last()).toContainText('Orphelin');
});

test('a trainer cannot open the linking page', async ({ page }) => {
  await mockBackend(page);
  await signIn(page, 'alpha@example.test');
  await page.waitForSelector('html[data-hub-ready=true]', { state: 'attached' });
  await page.goto('/#/interne/linking');
  await expect(page.getByRole('button', { name: 'Calculer les propositions' })).toHaveCount(0);
});


test('the AMO sees the referential profile of a trainer; the trainer never receives the staffing data', async ({ page }) => {
  await mockBackend(page);
  await signIn(page, 'amo@example.test');
  await page.goto('/#/interne/trainer-detail/901');
  const main = page.locator('#main-content');
  await expect(main).toContainText('Parcours fictif de data analyst.');
  await page.getByRole('tab', { name: 'Interne' }).or(page.getByRole('button', { name: 'Interne' })).first().click();
  await expect(main).toContainText('Référentiel Q1 2027');
  await expect(main).toContainText('Repère fictif');
  await expect(main.locator('.trainer-referential .client-fact-missing')).toHaveText('Non documenté');
  await page.getByRole('tab', { name: 'Performances' }).or(page.getByRole('button', { name: 'Performances' })).first().click();
  await expect(main).toContainText('4 mission(s) · note 8,5 (champ « NPS moyen » du registre)');
});

test('a trainer session carries no staffing data about its own profile', async ({ page }) => {
  await mockBackend(page);
  await signIn(page, 'alpha@example.test');
  await page.waitForSelector('html[data-hub-ready=true]', { state: 'attached' });
  expect(await page.evaluate('JSON.stringify(trainerProfileField(901).staffing ?? null)')).toBe('null');
  expect(await page.evaluate('trainers.find(t => t.id === 901).rate')).toBeNull();
});

test('Typeform answers tied to a past session count as held and feed the trainer indicators', async ({ page }) => {
  await mockBackend(page);
  await signIn(page, 'amo@example.test');
  await page.waitForSelector('html[data-hub-ready=true]', { state: 'attached' });
  expect(await page.evaluate('db.sessions.find(s => s.id === 502).status')).toBe('Réalisée');
  expect(await page.evaluate('db.sessions.find(s => s.id === 501).status')).toBe('Planifiée');
  expect(await page.evaluate('trainerNpsValue(901)')).toBe(9);
  expect(await page.evaluate('trainerFormationRating(901)')).toBe(4);
  expect(await page.evaluate('trainerFormationRating(901, true)')).toBeNull();
});

test('the AMO attaches a Typeform answer the Hub could not match', async ({ page }) => {
  const calls: string[] = [];
  await mockBackend(page, calls);
  await signIn(page, 'amo@example.test');
  await page.goto('/#/interne/linking');
  await expect(page.locator('.linking-typeform')).toContainText('À rattacher à la main · 1');
  await expect(page.locator('.linking-typeform')).toContainText('Inconnu SA (1)');
  await page.locator('.linking-evaluation select').selectOption('502');
  await expect.poll(() => calls.find(call => call.startsWith('SYNC link-evaluation'))).toContain('"sessionId":502');
  await expect(page.locator('.linking-evaluation')).toHaveCount(0);
});

test('a trainer never receives the Typeform answers', async ({ page }) => {
  await mockBackend(page);
  await signIn(page, 'alpha@example.test');
  await page.waitForSelector('html[data-hub-ready=true]', { state: 'attached' });
  expect(await page.evaluate('JSON.stringify(window.HubDemoData.realEvaluations)')).toBe('[]');
});
