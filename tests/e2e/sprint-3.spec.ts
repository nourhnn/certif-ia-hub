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
