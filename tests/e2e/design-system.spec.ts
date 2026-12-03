import { expect, test } from '@playwright/test';

test('route, details, browser history and refresh keep a single current item', async ({ page }, testInfo) => {
  const mobile = testInfo.project.name.includes('mobile');
  const menu = page.locator(mobile ? '.mobile-dock' : '.sidebar .nav');
  const current = menu.locator('[aria-current=page]');
  await page.goto('/#/interne/home');
  await expect(current).toHaveCount(1);
  await page.goto('/#/interne/scoping-calls');
  await expect(current).toHaveCount(1);
  await expect(current).toHaveText(/cadrage/i);
  await page.goto('/#/interne/trainer-detail/1');
  await expect(current).toHaveText(mobile ? /Plus/ : /Formateurs/);
  await page.goBack();
  await expect(current).toHaveText(/cadrage/i);
  await page.reload();
  await expect(current).toHaveCount(1);
  await page.goto('/#/formateur/trainer-home');
  await expect(current).toHaveCount(1);
  if (mobile) {
    await menu.getByRole('button', { name: 'Plus' }).click();
    await expect(current).toHaveCount(1);
    await expect(current).toHaveText(/Plus/);
    await expect(page.getByRole('dialog')).toBeVisible();
  }
});

test('keyboard focus stays in the settings dialog and returns to the opener', async ({ page }) => {
  await page.goto('/');
  const settings = page.getByRole('button', { name: 'Réglages' }).filter({ visible: true }).first();
  await settings.focus();
  await expect(settings).toBeFocused();
  expect(await settings.evaluate(node => getComputedStyle(node).outlineStyle)).not.toBe('none');
  await settings.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Réglages' });
  await expect(dialog.getByRole('heading', { name: 'Réglages' })).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(dialog.locator(':focus')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(settings).toBeFocused();
});

test('Atelier uses motion preferences and standard typography in both schemes', async ({ page }) => {
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await page.goto('/#/interne/home');
    await page.evaluate(tone => localStorage.setItem('certifia-hub-theme', tone), colorScheme);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-hub-tone', colorScheme);
    expect(await page.locator('body').evaluate(node => getComputedStyle(node).fontFamily)).toContain('system-ui');
    await page.getByRole('button', { name: 'Réglages' }).filter({ visible: true }).first().click();
    const modal = page.getByRole('dialog', { name: 'Réglages' });
    expect(await modal.evaluate(node => getComputedStyle(node).animationName)).toBe('none');
    await page.keyboard.press('Escape');
  }
});

test('semantic badge palettes meet normal-text contrast in both themes', async ({ page }) => {
  await page.goto('/#/interne/home');
  for (const tone of ['light', 'dark']) {
    await page.evaluate(tone => localStorage.setItem('certifia-hub-theme', tone), tone);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-hub-tone', tone);
    const ratios = await page.evaluate(() => {
      const styles = getComputedStyle(document.documentElement);
      const luminance = (hex: string) => {
        const channels = (hex.trim().slice(1).match(/.{2}/g) ?? []).map(channel => {
          const value = Number.parseInt(channel, 16) / 255;
          return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
        });
        return .2126 * channels[0] + .7152 * channels[1] + .0722 * channels[2];
      };
      return ['info', 'wait', 'action', 'success', 'danger', 'neutral'].map(family => {
        const text = luminance(styles.getPropertyValue(`--ds-badge-${family}`));
        const surface = luminance(styles.getPropertyValue(`--ds-badge-${family}-bg`));
        return (Math.max(text, surface) + .05) / (Math.min(text, surface) + .05);
      });
    });
    for (const ratio of ratios) expect(ratio).toBeGreaterThanOrEqual(4.5);
  }
});

test('visible navigation focus, reporting label and input focus follow Atelier tokens', async ({ page }, testInfo) => {
  await page.goto('/#/interne/home');
  const menu = page.locator(testInfo.project.name.includes('mobile') ? '.mobile-dock' : '.sidebar .nav');
  const active = menu.locator('[aria-current=page]');
  await active.focus();
  await expect(active).toBeFocused();
  expect(await active.evaluate(node => getComputedStyle(node).outlineWidth)).toBe('2px');
  await page.goto('/#/interne/reporting');
  const field = page.getByLabel('Période');
  await expect(page.locator('label[for=report-month]')).toBeVisible();
  expect(await field.evaluate(node => (node as HTMLInputElement).labels?.[0]?.textContent)).toBe('Période');
  await field.focus();
  await expect(field).toBeFocused();
  expect(await field.evaluate(node => getComputedStyle(node).outlineWidth)).toBe('2px');
});

test('Monthly fits 768px and leaves its data tables in the document', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 900 });
  for (const theme of ['light', 'dark']) {
    await page.goto('/#/interne/reporting');
    await page.evaluate(tone => localStorage.setItem('certifia-hub-theme', tone), theme);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-hub-tone', theme);
    await expect(page.locator('.monthly-report-table').first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(768);
  }
});

test('keyboard activates the selected segment and lateness coexists with review status', async ({ page }) => {
  await page.goto('/#/interne/home');
  await expect(page.locator('html')).toHaveAttribute('data-hub-ready', 'true');
  await page.evaluate(() => {
    const key = 'certifia-hub-html-v1-demo';
    const saved = JSON.parse(localStorage.getItem(key) ?? '{}');
    const doc = saved.data.deliverables.find((item: { id: string }) => item.id === 'D3');
    doc.title = 'Support fictif à corriger';
    doc.status = 'À corriger';
    doc.dueDate = '2020-01-01';
    localStorage.setItem(key, JSON.stringify(saved));
  });
  await page.goto('/#/formateur/trainer-docs');
  await page.reload();
  const views = page.getByRole('group', { name: 'Présentation des livrables' });
  await expect(views.getByRole('button', { name: 'Par mission' })).toHaveAttribute('aria-pressed', 'true');
  const list = views.getByRole('button', { name: 'Liste globale' });
  await list.focus();
  await list.press('Enter');
  await expect(list).toHaveAttribute('aria-pressed', 'true');
  const row = page.locator('.doc-row').filter({ hasText: 'Support fictif à corriger' });
  await expect(row.locator('.ds-status-action')).toHaveText('À corriger');
  await expect(row.locator('.ds-status-danger')).toHaveText('En retard');
  await page.goto('/#/interne/session-detail/101');
  await expect(row.locator('.ds-status-action')).toHaveText('À corriger');
  await expect(row.locator('.ds-status-danger')).toHaveText('En retard');
});
