import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, devices, webkit } from 'playwright';

const baseline = process.env.BASELINE_URL || 'http://127.0.0.1:4181/';
const baselineLabel = process.env.BASELINE_LABEL || 'v74';
const candidate = process.env.HUB_URL || 'http://127.0.0.1:4173/';
const output = process.env.QA_OUTPUT || 'qa-results/v74';
const routes = {
  interne: ['home', 'formations', 'clients', 'trainers', 'staffing', 'planning', 'scoping-calls', 'documents', 'reporting'],
  formateur: ['trainer-home', 'trainer-missions', 'trainer-calendar', 'trainer-scoping', 'trainer-docs', 'trainer-tasks', 'trainer-profile'],
};
const widths = [320, 375, 390, 768, 1024, 1440];
const records = [];
const interactions = [];

async function checkSharedControls(page, role) {
  const closeDialog = async (dialog) => {
    await dialog.getByRole('button', { name: 'Fermer', exact: true }).click();
    await dialog.waitFor({ state: 'hidden' });
  };

  await page.getByRole('button', { name: 'Rechercher dans le Hub', exact: true }).click();
  const search = page.getByRole('dialog');
  await search.locator('#hub-search-query').fill(role === 'interne' ? 'Formations' : 'Mon agenda');
  const results = search.locator('#hub-search-results li');
  await results.first().waitFor();
  const searchResults = await results.count();
  await closeDialog(search);

  await page.getByRole('button', { name: /^Notifications/ }).click();
  const notifications = page.getByRole('dialog', { name: 'Centre de notifications' });
  await notifications.waitFor();
  await closeDialog(notifications);

  await page.getByRole('button', { name: 'Réglages', exact: true }).click();
  const settings = page.getByRole('dialog', { name: 'Réglages' });
  const selected = await settings.locator('input[name="hub-theme"]:checked').inputValue();
  const next = selected === 'dark' ? 'light' : 'dark';
  await settings.locator('label:has(#hub-theme-' + next + ')').click();
  const checked = await page.evaluate(() => ({
    tone: document.documentElement.dataset.hubTone,
    stored: localStorage.getItem('certifia-hub-theme'),
  }));
  await settings.locator('label:has(#hub-theme-' + selected + ')').click();
  await closeDialog(settings);
  return { searchResults, ...checked };
}
await mkdir(output, { recursive: true });

for (const [engine, browserType, sizes] of [['chromium', chromium, widths], ['webkit', webkit, [320, 375, 390]]]) {
  const browser = await browserType.launch();
  try {
    for (const width of sizes) {
      for (const theme of ['light', 'dark']) {
        for (const [version, origin] of [[baselineLabel, baseline], ['candidate', candidate]]) {
          const context = await browser.newContext({
            ...(engine === 'webkit' ? devices['iPhone 13'] : {}),
            viewport: { width, height: width < 768 ? 844 : 900 },
            serviceWorkers: 'block',
            reducedMotion: 'reduce',
            timezoneId: 'Europe/Paris',
          });
          try {
            await context.route('https://fonts.googleapis.com/**', (route) => route.abort());
            await context.route('https://fonts.gstatic.com/**', (route) => route.abort());
            await context.addInitScript((tone) => localStorage.setItem('certifia-hub-theme', tone), theme);
            const page = await context.newPage();
            await page.clock.setFixedTime(new Date('2026-12-03T11:00:00+01:00'));
            page.setDefaultTimeout(5000);
            const errors = [];
            page.on('pageerror', (error) => errors.push(error.name));
            for (const [role, pages] of Object.entries(routes)) {
              for (const path of pages) {
                const before = errors.length;
                const route = role + '/' + path;
                try {
                  await page.goto(new URL('#/' + route, origin).href, { waitUntil: 'domcontentloaded' });
                  await page.locator('#main-content').waitFor({ timeout: 5000 });
                  if (version === 'candidate') await page.locator('html[data-hub-ready=true]').waitFor({ state: 'attached' });
                  const state = await page.evaluate(() => ({
                    title: document.title,
                    tone: document.documentElement.dataset.hubTone,
                    overflow: document.documentElement.scrollWidth - innerWidth,
                    mobileTabs: [...document.querySelectorAll('.mobile-dock button')].filter((button) => button.getClientRects().length).length,
                  }));
                  const id = [engine, width, theme, version, path].join('-');
                  // The V74 client fixture may contain identifying data. Keep detailed records out of screenshots.
                  if (path === 'home' || path === 'trainer-home') {
                    await page.screenshot({
                      path: join(output, id + '.png'),
                      animations: 'disabled',
                      mask: [page.locator('#main-content')],
                      maskColor: '#cac0da',
                    });
                  }
                  records.push({ engine, width, theme, version, route, ...state, errors: errors.slice(before) });
                  if ((path === 'home' || path === 'trainer-home') && (width === 390 || width === 1440)) {
                    const trial = { engine, width, theme, version, role };
                    try {
                      interactions.push({ ...trial, ...await checkSharedControls(page, role) });
                    } catch (error) {
                      interactions.push({ ...trial, failure: error.name });
                      // A dialog might still be open. Reset before measuring another screen.
                      await page.reload();
                    }
                  }
                } catch (error) {
                  records.push({ engine, width, theme, version, route, error: error.name });
                }
              }
            }
          } finally {
            await context.close();
          }
        }
      }
    }
  } finally {
    await browser.close();
  }
}

await writeFile(join(output, 'matrix.json'), JSON.stringify(records, null, 2));
await writeFile(join(output, 'interactions.json'), JSON.stringify(interactions, null, 2));
console.log(JSON.stringify({
  cases: records.length,
  failures: records.filter((row) => row.error || row.errors?.length).length,
  sharedControlCases: interactions.length,
  sharedControlFailures: interactions.filter((row) => row.failure).length,
}));
