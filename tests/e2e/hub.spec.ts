import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route('https://fonts.googleapis.com/**', route => route.abort());
  await page.route('https://fonts.gstatic.com/**', route => route.abort());
});

test('AMO startup and direct routes', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/#/interne/home');
  await expect(page.locator('#main-content')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-hub-ready', 'true');
  await page.goto('/#/interne/formations');
  await expect(page.locator('#main-content')).toContainText('Formation');
  await page.goto('/#/interne/scoping-calls');
  await expect(page).toHaveTitle(/cadrage/i);
  expect(errors).toEqual([]);
});

test('Formateur startup, agenda and livrables', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/#/formateur/trainer-calendar');
  await expect(page.locator('html')).toHaveAttribute('data-hub-ready', 'true');
  await expect(page.locator('.av2-root')).toBeVisible();
  await page.goto('/#/formateur/trainer-docs');
  await expect(page.locator('#main-content')).toBeVisible();
  await expect(page.locator('#main-content')).not.toContainText('Carton rouge');
  expect(errors).toEqual([]);
});

test('navigation stays inside viewport', async ({ page }, info) => {
  await page.goto('/#/interne/home');
  await expect(page.locator('html')).toHaveAttribute('data-hub-ready', 'true');
  if (info.project.name === 'mobile-webkit') {
    await expect(page.locator('.mobile-dock button:visible')).toHaveCount(5);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('invalid cross-role route falls back to trainer home', async ({ page }) => {
  await page.goto('/#/formateur/staffing');
  await expect(page.locator('html')).toHaveAttribute('data-hub-ready', 'true');
  await expect(page.locator('#main-content')).toBeVisible();
  await expect(page.locator('#main-content')).toContainText(/Bonjour|Mon espace|Accueil/);
  await expect(page.locator('#main-content')).not.toContainText('Staffing assisté');
});
