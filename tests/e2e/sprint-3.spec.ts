import { expect, test } from '@playwright/test';

const storageKey = 'certifia-hub-html-v1-demo';

test('sent offers survive reload and unsent offers stay out of the trainer portal', async ({ page }) => {
  await page.goto('/#/interne/home');
  await expect(page.locator('html')).toHaveAttribute('data-hub-ready', 'true');
  await page.evaluate((key) => {
    const persisted = JSON.parse(localStorage.getItem(key) ?? '{}');
    persisted.data.proposals.push(
      { id: 'P91', sessionId: 102, trainerId: 1, status: 'Brouillon', sent: false, conditions: 'Recette brouillon invisible' },
      { id: 'P92', sessionId: 102, trainerId: 1, status: 'Autorisée à l’envoi', sent: false, conditions: 'Recette autorisée invisible' },
      { id: 'P93', sessionId: 102, trainerId: 2, status: 'Envoyée', sent: true, conditions: 'Recette autre destinataire' },
      { id: 'P94', sessionId: 102, trainerId: 1, status: 'Envoyée', sent: true, expiresAt: '2099-01-01T10:00:00Z', conditions: 'Recette envoyée visible' },
      { id: 'P95', sessionId: 102, trainerId: 1, status: 'Refusée', sent: true, conditions: 'Recette historique refusée' },
    );
    localStorage.setItem(key, JSON.stringify(persisted));
    localStorage.setItem(key + '-active-trainer', '1');
  }, storageKey);
  await page.goto('/#/formateur/trainer-missions');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-hub-ready', 'true');
  const main = page.locator('#main-content');
  await expect(main.getByText('Recette envoyée visible', { exact: false })).toBeVisible();
  for (const text of ['Recette brouillon invisible', 'Recette autorisée invisible', 'Recette autre destinataire']) {
    await expect(main.getByText(text, { exact: false })).toHaveCount(0);
  }
  await expect(main.getByText('Recette historique refusée', { exact: false })).toBeHidden();
  await main.locator('summary').filter({ hasText: 'Historique' }).click();
  await expect(main.getByText('Recette historique refusée', { exact: false })).toBeVisible();
});

test('session cancellation preserves other sessions and the closure checklist after reload', async ({ page }) => {
  await page.goto('/#/interne/session-detail/102');
  await expect(page.locator('html')).toHaveAttribute('data-hub-ready', 'true');
  page.once('dialog', (dialog) => void dialog.accept());
  await page.getByRole('button', { name: 'Annuler la session' }).click();
  await expect(page.getByRole('heading', { name: 'Annulée — clôture en cours' })).toBeVisible();
  await page.getByLabel('Informer les formateurs').check();
  await page.reload();
  await expect(page.getByLabel('Informer les formateurs')).toBeChecked();
  const data = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}').data, storageKey);
  expect(data.sessions.find((session: { id: number }) => session.id === 102).status).toBe('Annulée');
  expect(data.sessions.find((session: { id: number }) => session.id === 105).status).toBe('Réalisée');
  expect(data.proposals.find((proposal: { id: string }) => proposal.id === 'P1').status).toBe('Retirée');
});

test('AMO creates a versioned complementary deliverable and can reopen it after automatic validation', async ({ page }) => {
  await page.goto('/#/interne/session-detail/102');
  await expect(page.locator('html')).toHaveAttribute('data-hub-ready', 'true');
  await page.getByRole('button', { name: 'Ajouter un livrable' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Nom', { exact: true }).fill('Synthèse de recette');
  await dialog.getByLabel('Description').fill('Description fictive');
  await dialog.getByLabel('Échéance').fill('2099-01-10');
  await dialog.getByLabel('Rattachement').selectOption('formation');
  await dialog.getByLabel('Texte', { exact: true }).check();
  await dialog.getByLabel('Lien', { exact: true }).check();
  await dialog.getByLabel('Validation AMO obligatoire').uncheck();
  await dialog.getByRole('button', { name: 'Créer le livrable' }).click();
  await dialog.getByRole('button', { name: 'Déposer un fichier' }).click();
  await dialog.getByLabel('Mode de dépôt').selectOption('text');
  await dialog.getByLabel('Lien HTTPS ou texte').fill('Contenu fictif <script>non exécuté</script>');
  await dialog.getByRole('button', { name: 'Déposer le fichier' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Ajoutez une note de dépôt' })).toBeVisible();
  await dialog.getByLabel('Note accompagnant le dépôt').fill('Note fictive');
  await dialog.getByRole('button', { name: 'Déposer le fichier' }).click();
  await expect(dialog.getByText('Validé', { exact: true })).toBeVisible();
  await expect(dialog.getByText('Contenu fictif <script>non exécuté</script>')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Déposer un fichier' })).toHaveCount(0);

  page.once('dialog', (confirmation) => void confirmation.accept());
  await dialog.getByRole('button', { name: 'Autoriser une nouvelle version' }).click();
  await dialog.getByRole('button', { name: 'Déposer une nouvelle version' }).click();
  await dialog.getByLabel('Mode de dépôt').selectOption('link');
  await dialog.getByLabel('Lien HTTPS ou texte').fill('javascript:alert(1)');
  await dialog.getByLabel('Note accompagnant le dépôt').fill('Seconde note fictive');
  await dialog.getByRole('button', { name: 'Déposer le fichier' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Indiquez une URL HTTPS valide' })).toBeVisible();
  await dialog.getByLabel('Lien HTTPS ou texte').fill('https://example.test/recette');
  await dialog.getByRole('button', { name: 'Déposer le fichier' }).click();
  await expect(dialog.getByRole('link', { name: /Ouvrir le lien/ })).toHaveAttribute('href','https://example.test/recette');
  await expect(dialog.getByText('Contenu fictif <script>non exécuté</script>')).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Synthèse de recette' }).click();
  await expect(dialog.getByRole('link', { name: /Ouvrir le lien/ })).toBeVisible();
});

test('a late trainer deliverable escalates once and resolves after validation', async ({ page }) => {
  await page.goto('/#/interne/home');
  await expect(page.locator('html')).toHaveAttribute('data-hub-ready', 'true');
  await page.evaluate((key) => {
    const saved = JSON.parse(localStorage.getItem(key) ?? '{}');
    const doc = saved.data.deliverables.find((item: { id: string }) => item.id === 'D3');
    doc.status = 'À fournir';
    doc.dueDate = '2020-01-01';
    localStorage.setItem(key, JSON.stringify(saved));
  }, storageKey);
  await page.reload();
  await expect(page.locator('#main-content')).toBeVisible();
  await page.reload();
  await expect(page.locator('#main-content')).toBeVisible();
  const result = await page.evaluate((key) => {
    const saved = JSON.parse(localStorage.getItem(key) ?? '{}');
    const active = (recipient: string) => Object.keys(saved.data.operationalNotices[recipient] ?? {})
      .filter((id) => id.startsWith('deadline:D3:') && !saved.data.operationalNotices[recipient][id].resolved);
    const counts = ['amo', 'trainer-1', 'trainer-2'].map((recipient) => active(recipient).length);
    saved.data.deliverables.find((item: { id: string }) => item.id === 'D3').status = 'Validé';
    localStorage.setItem(key, JSON.stringify(saved));
    return counts;
  }, storageKey);
  expect(result).toEqual([1, 1, 0]);
  await page.reload();
  await expect(page.locator('#main-content')).toBeVisible();
  const open = await page.evaluate((key) => {
    const saved = JSON.parse(localStorage.getItem(key) ?? '{}');
    return ['amo','trainer-1'].flatMap((recipient) => Object.entries(saved.data.operationalNotices[recipient] ?? {})
      .filter(([id, notice]) => id.startsWith('deadline:D3:') && !(notice as {resolved?: boolean}).resolved));
  }, storageKey);
  expect(open).toEqual([]);
});

test('rescheduling records previous dates and deadlines', async ({ page }) => {
  await page.goto('/#/interne/session-detail/102');
  await expect(page.locator('html')).toHaveAttribute('data-hub-ready', 'true');
  const before = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}').data.sessions
    .find((session: { id: number }) => session.id === 102).date as string, storageKey);
  await page.getByRole('button', { name: /Reporter la session/ }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Date', { exact: true }).fill('2098-12-10');
  await dialog.getByRole('button', { name: 'Enregistrer les modifications (démo)' }).click();
  await expect(dialog).toHaveCount(0);
  await page.reload();
  await expect(page.locator('#main-content')).toBeVisible();
  const result = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}').data.sessions
    .find((session: { id: number }) => session.id === 102), storageKey);
  expect(result.date).toBe('2098-12-10');
  expect(result.scheduleHistory.at(-1)).toMatchObject({ date: before, deadlines: expect.any(Array) });
});

test('partial formation cancellation preserves the completed session and approved audit', async ({ page }) => {
  await page.goto('/#/interne/formation-detail/F1');
  await expect(page.locator('html')).toHaveAttribute('data-hub-ready', 'true');
  page.once('dialog', (confirmation) => void confirmation.accept());
  await page.getByRole('button', { name: 'Annuler les sessions restantes' }).click();
  await expect(page.getByRole('heading', { name: 'Annulation partielle · Clôture en cours' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Annulation partielle · Clôture en cours' })).toBeVisible();
  const states = await page.evaluate((key) => {
    const data = JSON.parse(localStorage.getItem(key) ?? '{}').data;
    return {
      completed: data.sessions.find((session: { id: number }) => session.id === 105).status,
      upcoming: data.sessions.find((session: { id: number }) => session.id === 101).status,
      audit: data.deliverables.find((doc: { id: string }) => doc.id === 'D1').status,
    };
  }, storageKey);
  expect(states).toEqual({ completed:'Réalisée', upcoming:'Annulée', audit:'Validé' });
});
