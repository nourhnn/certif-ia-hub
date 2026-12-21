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
    await menu.getByRole('button', { name: 'Livrables' }).click();
    await expect(current).toHaveText(/Livrables/);
    await page.getByRole('button', { name: 'Réglages' }).filter({ visible: true }).click();
    await expect(current).toHaveCount(1);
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

test('Atelier uses motion preferences and standard typography in both schemes', async ({ page }, testInfo) => {
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await page.goto('/#/interne/home');
    await page.evaluate(tone => localStorage.setItem('certifia-hub-theme', tone), colorScheme);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-hub-tone', colorScheme);
    const mobile = testInfo.project.name.includes('mobile');
    const family = await page.locator('body').evaluate(node => getComputedStyle(node).fontFamily);
    expect(family.startsWith(mobile ? 'system-ui' : 'Inter')).toBe(true);
    if (!mobile) {
      expect(await page.evaluate(async () => (await document.fonts.load('400 14px Inter')).length)).toBe(1);
    }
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
  await page.getByText('Autres vues et bilans', { exact: true }).click();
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

test('planning filters cap overlays and keep the selected view in both themes', async ({ page }, testInfo) => {
  const mobile = testInfo.project.name.includes('mobile');
  for (const tone of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: tone });
    await page.goto('/#/interne/planning');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-hub-tone', tone);
    // No agenda is preselected: the AMO starts from the team view and adds trainers one by one.
    const bar = page.locator('.pf-bar');
    await expect(bar.locator('.pf-chip')).toHaveCount(0);
    await bar.locator('.pf-add-button').click();
    const options = bar.locator('.pf-option');
    expect(await options.count()).toBeGreaterThan(5);
    await bar.locator('.pf-option[aria-checked="false"]').first().click();
    await expect(bar.locator('.pf-pop')).toBeHidden();
    for (let index = 1; index < 5; index += 1) {
      await bar.locator('.pf-add-button').click();
      await bar.locator('.pf-option[aria-checked="false"]:not([disabled])').first().click();
    }
    await expect(bar.locator('.pf-chip')).toHaveCount(5);
    await bar.locator('.pf-add-button').click();
    await expect(bar.locator('.pf-option[aria-checked="false"][disabled]').first()).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(bar.locator('.pf-pop')).toBeHidden();
    await bar.locator('.pf-chip .pf-remove').first().click();
    await expect(bar.locator('.pf-chip')).toHaveCount(4);
    const views = page.getByRole('group', { name: 'Vue de l’agenda' }).filter({ visible: true });
    await views.getByRole('button', { name: 'Jour' }).click();
    await expect(views.getByRole('button', { name: 'Jour' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator(mobile ? '.agenda-day-summary' : '.planning-hours')).toBeVisible();
  }
});

test('search groups permitted results after switching roles', async ({ page }) => {
  const trigger = page.getByRole('button', { name: 'Rechercher dans le Hub' }).filter({ visible: true }).first();
  await page.goto('/#/interne/home');
  await trigger.click();
  const search = page.getByRole('dialog', { name: 'Rechercher dans le Hub' });
  const input = search.getByRole('searchbox');
  await input.fill('Formateurs');
  await expect(search.getByRole('heading', { name: 'Page', exact: true })).toBeVisible();
  await expect(search.getByRole('button', { name: 'Annuaire Formateurs' })).toBeVisible();
  await input.press('ArrowDown');
  await expect(search.locator('.hub-search-result').first()).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(input).toBeFocused();
  await page.goto('/#/formateur/trainer-home');
  await trigger.click();
  await input.fill('Annuaire Formateurs');
  await expect(search.getByRole('status')).toHaveText('Aucun résultat.');
  await input.fill('cadrage');
  await expect(search.getByRole('button', { name: 'Call de cadrage' })).toBeVisible();
});

test('AMO observations persist with a private follow-up', async ({ page }) => {
  await page.goto('/#/interne/trainer-detail/1');
  await page.getByRole('button', { name: /^Notes(?: \(\d+\))?$/ }).click();
  await page.getByRole('button', { name: 'Nouvelle observation' }).click();
  const dialog = page.getByRole('dialog', { name: 'Nouvelle observation' });
  const observation = dialog.getByLabel('Observation', { exact: true });
  await dialog.getByRole('button', { name: 'Insérer @' }).click();
  await expect(observation).toBeFocused();
  await expect(observation).toHaveValue('@');
  await observation.fill('Observation AMO de recette locale.');
  await dialog.getByLabel('Pièce jointe facultative').setInputFiles({
    name: 'observation-recette.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4 recette'),
  });
  await dialog.getByLabel('Action de suivi').fill('Revoir la préparation');
  await dialog.getByLabel('Échéance du suivi').fill('2099-12-03');
  await dialog.getByRole('button', { name: 'Enregistrer l’observation' }).click();
  await expect(dialog).toHaveCount(0);
  await page.reload();
  await page.getByRole('button', { name: /^Notes(?: \(\d+\))?$/ }).click();
  await expect(page.getByText('Observation AMO de recette locale.')).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Télécharger · observation-recette.pdf' }).click();
  expect((await download).suggestedFilename()).toBe('observation-recette.pdf');
  await page.getByRole('button', { name: 'Terminer le suivi' }).click();
  await expect(page.getByText('Suivi terminé', { exact: true })).toBeVisible();
  await page.goto('/#/formateur/trainer-profile');
  await expect(page.getByText('Observation AMO de recette locale.')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Nouvelle observation' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /observation-recette/ })).toHaveCount(0);
});

test('mobile home shows the week before priority actions in both roles', async ({ page }, testInfo) => {
  test.skip(!testInfo.project.name.includes('mobile'), 'Mobile layout only');
  for (const [route, preview] of [
    ['interne/home', 'pd-contact-preview'],
    ['formateur/trainer-home', 'pd-trainer-preview'],
  ]) {
    await page.goto('/#/' + route);
    const week = page.getByRole('group', { name: 'Jour de la semaine' });
    await expect(week).toBeVisible();
    await week.getByRole('button').first().click();
    await expect(week.getByRole('button').first()).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#' + preview)).toBeVisible();
    expect(await page.locator('#' + preview).evaluate(node =>
      Boolean(node.compareDocumentPosition(document.querySelector('.mv3-section-heading')!) & Node.DOCUMENT_POSITION_FOLLOWING),
    )).toBe(true);
  }
});

test('client fiche switches sections in place', async ({ page }) => {
  await page.goto('/#/interne/client-detail/C1');
  const sections = page.getByRole('group', { name: 'Sections de la fiche client' });
  await sections.evaluate(node => node.setAttribute('data-recette', 'stable'));
  await expect(sections.getByRole('button', { name: 'Formations' })).toHaveAttribute('aria-pressed', 'true');
  await sections.getByRole('button', { name: 'Documents' }).click();
  await expect(sections.getByRole('button', { name: 'Documents' })).toBeFocused();
  await expect(page.getByRole('heading', { name: 'Documents', exact: true })).toBeVisible();
  await sections.getByRole('button', { name: 'Entreprise' }).click();
  await expect(page.getByRole('heading', { name: 'Informations sur l’entreprise' })).toBeVisible();
  await sections.getByRole('button', { name: 'Formations' }).click();
  await expect(page.locator('[data-client-section="formations"]')).toBeVisible();
  await expect(sections.getByRole('button', { name: 'Formations' })).toBeFocused();
  await expect(sections).toHaveAttribute('data-recette', 'stable');
});

test('trainer fiche preserves its tab bar and vertical position', async ({ page }) => {
  await page.goto('/#/interne/trainer-detail/4');
  const tabs = page.locator('.reference-fiche-tabs');
  await tabs.evaluate(bar => {
    bar.setAttribute('data-recette', 'stable');
    const panel = document.getElementById('reference-fiche-panel');
    if (panel) panel.style.minHeight = '1000px';
    window.scrollTo({ top: 180, behavior: 'instant' });
  });
  const position = await page.evaluate(() => window.scrollY);
  await tabs.getByRole('button', { name: 'Missions', exact: true }).click();
  await expect(tabs).toHaveAttribute('data-recette', 'stable');
  await expect(tabs.getByRole('button', { name: 'Missions', exact: true })).toBeFocused();
  expect(await page.evaluate(() => window.scrollY)).toBe(position);
});

test('AMO mobile planning shows the full week and scoping retains its four summary facts', async ({ page }, testInfo) => {
  test.skip(!testInfo.project.name.includes('mobile'), 'Mobile layout only');
  await page.goto('/#/interne/planning');
  await expect(page.locator('.planning-calendar .agenda-day-summary:visible')).toHaveCount(7);
  await expect(page.locator('.planning-calendar .agenda-week-strip')).toHaveCount(0);
  await page.goto('/#/interne/scoping-calls');
  await page.locator('.scope-list .scope-item').first().click();
  await expect(page.locator('.scope-facts > div:visible')).toHaveCount(4);
  const back = page.locator('.mobile-app-head').getByRole('button', { name: 'Retour à la liste' });
  await expect(back).toBeVisible();
  await page.getByRole('tab', { name: 'Planifier' }).click();
  await page.locator('.scope-handoff summary').filter({ hasText: 'Passation AE' }).click();
  const date = page.getByLabel('Date de passation');
  await expect(date).toBeVisible();
  expect(await date.evaluate(node => node.getBoundingClientRect().right <= innerWidth)).toBe(true);
  await back.click();
  await expect(page.locator('.scope-list')).toBeVisible();
});

test('trainer and client fiches share the identity, tabs and content layout', async ({ page }) => {
  for (const [route, tab] of [['trainer-detail/1', 'Profil'], ['client-detail/C1', 'Formations']]) {
    await page.goto('/#/interne/' + route);
    const fiche = page.locator('.reference-fiche');
    await expect(fiche.locator('.reference-fiche-identity h1')).toBeVisible();
    await expect(fiche.locator('.reference-fiche-tabs').getByRole('button', { name: tab, exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(fiche.locator('.reference-fiche-body')).toBeVisible();
    expect(await fiche.evaluate(node => node.getBoundingClientRect().right <= innerWidth)).toBe(true);
  }
  await expect(page.getByRole('heading', { name: /^À venir ·/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: /^Passées ·/ })).toBeVisible();
  await page.goto('/#/interne/client-detail/C2');
  await expect(page.locator('.reference-fiche-identity h1')).toHaveText('Studio Nova');
  await page.reload();
  await expect(page.locator('.reference-fiche-identity h1')).toHaveText('Studio Nova');
});

test('mobile directories open client and trainer fiches from alphabetical contact lists', async ({ page }, testInfo) => {
  test.skip(!testInfo.project.name.includes('mobile'), 'Mobile layout only');
  for (const [route, name] of [['trainers', 'Laurent Morel'], ['clients', 'Groupe Atlas']]) {
    await page.goto('/#/interne/' + route);
    const directory = page.locator('.directory-index');
    await expect(directory.locator('.directory-letter').first()).toBeVisible();
    await directory.getByRole('button', { name: new RegExp(name) }).click();
    await expect(page.locator('.reference-fiche-identity h1')).toHaveText(name);
  }
});

test('Monthly draws weekly bars only for recorded completed sessions', async ({ page }) => {
  await page.goto('/#/interne/reporting');
  await page.getByLabel('Période').fill('2026-11');
  const chart = page.getByRole('list', { name: 'Sessions réalisées par semaine' });
  await expect(chart).toBeVisible();
  expect(await chart.getByRole('listitem').count()).toBeGreaterThan(0);
  await page.getByLabel('Période').fill('2099-12');
  await expect(chart).toHaveCount(0);
  await expect(page.getByText('Aucune session réalisée sur cette période.')).toBeVisible();
});

test('staffing shows the selected session before its suggested trainers', async ({ page }) => {
  await page.goto('/#/interne/staffing');
  const panel = page.locator('#ops-candidates');
  await expect(panel.locator('.ops-staff-session-header h2')).toBeVisible();
  await expect(panel.getByRole('heading', { name: 'Formateurs suggérés' })).toBeVisible();
  await panel.getByRole('button', { name: 'Voir la fiche session' }).click();
  await expect(page).toHaveURL(/session-detail/);
});

test('staffing keeps every directory trainer as a candidate and explains each blocker', async ({ page }) => {
  await page.goto('/#/interne/staffing');
  const panel = page.locator('#ops-candidates');
  const directorySize = await page.evaluate<number>('trainers.length');
  const cards = panel.locator('.staffing-profile');
  await expect(cards).toHaveCount(directorySize);
  await expect(panel.locator('[data-candidate-summary]')).toContainText(`${directorySize} formateur(s) du référentiel`);
  const standings = await cards.evaluateAll(nodes => nodes.map(node => node.getAttribute('data-standing')));
  expect(standings.every(Boolean)).toBe(true);
  for (const card of await cards.all()) {
    const standing = await card.getAttribute('data-standing');
    const prepare = card.getByRole('button', { name: /Préparer une proposition/ });
    await expect(prepare).toHaveCount(standing === 'ready' ? 1 : 0);
    await expect(card.locator('.ops-candidate-standing')).not.toBeEmpty();
  }
});

test('mobile sheets dismiss using the grip and restore focus', async ({ page }, testInfo) => {
  test.skip(!testInfo.project.name.includes('mobile'), 'Mobile layout only');
  await page.goto('/#/interne/home');
  const opener = page.getByRole('button', { name: 'Réglages' }).filter({ visible: true }).first();
  await opener.focus();
  await opener.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Réglages' });
  const grip = await dialog.getByRole('button', { name: 'Fermer en glissant' }).boundingBox();
  if (!grip) throw new Error('Poignée de fermeture invisible');
  const x = grip.x + grip.width / 2;
  const y = grip.y + grip.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + 100, { steps: 4 });
  await page.mouse.up();
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();
});

test('Monthly lets the AMO change period, open a KPI, inspect a week and switch analyses', async ({ page }) => {
  await page.goto('/#/interne/reporting');
  const period = page.getByLabel('Période');
  await period.fill('2026-11');
  await page.getByRole('button', { name: 'Mois suivant' }).click();
  await expect(period).toHaveValue('2026-12');
  await page.getByRole('button', { name: 'Mois précédent' }).click();
  await expect(period).toHaveValue('2026-11');

  const kpi = page.locator('[data-monthly-kpi=sessions]');
  const realised = Number(await kpi.locator('strong').textContent());
  await kpi.click();
  await expect(kpi).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#monthly-kpi-detail .monthly-detail-list li')).toHaveCount(realised);
  await kpi.click();
  await expect(page.locator('#monthly-kpi-detail')).toHaveCount(0);

  const week = page.locator('.monthly-week:not([disabled])').first();
  const count = Number(await week.locator('strong').textContent());
  await week.click();
  await expect(week).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('region', { name: 'Sessions de la semaine sélectionnée' }).locator('li')).toHaveCount(count);

  await expect(page.getByRole('tabpanel')).toContainText('NPS et note de formation par client');
  await page.getByRole('tab', { name: 'Clients' }).press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Formateurs' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tab', { name: 'Formateurs' })).toBeFocused();
  await expect(page.getByRole('tabpanel')).toContainText('Activité des formateurs');
  await page.getByRole('tab', { name: 'Bonus et qualité' }).click();
  await expect(page.getByRole('tabpanel')).toContainText('Ponctualité et suivi qualité');
  await expect(page.locator('[data-monthly-kpi=punctuality] strong')).not.toContainText('NaN');
});
