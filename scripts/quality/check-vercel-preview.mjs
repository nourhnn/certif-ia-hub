import assert from 'node:assert/strict';
import { chromium, devices, webkit } from 'playwright';

const url = new URL(process.argv[2]);
assert.equal(url.protocol, 'https:');
assert.ok(url.hostname.endsWith('.vercel.app'), 'Use the exact Vercel Preview hostname');
const token = process.env.VERCEL_OIDC_TOKEN;
assert.ok(token, 'An existing development OIDC session is required');

for (const [type, device] of [[chromium, devices['Desktop Chrome']], [webkit, devices['iPhone 13']]]) {
  const browser = await type.launch();
  try {
    const context = await browser.newContext({ ...device, serviceWorkers: type === chromium ? 'allow' : 'block' });
    await context.route('**/*', async (route) => {
      if (new URL(route.request().url()).origin !== url.origin) return route.abort();
      const response = await route.fetch({
        headers: { ...route.request().headers(), 'x-vercel-trusted-oidc-idp-token': token },
        maxRedirects: 0,
      });
      return route.fulfill({ response });
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.name));
    for (const [path, content] of [
      ['#/interne/scoping-calls', '#main-content'],
      ['#/formateur/trainer-calendar', '.av2-root'],
    ]) {
      const response = await page.goto(new URL(path, url).href);
      assert.ok(!response || response.ok(), 'Preview route should return a successful HTTP status');
      await page.locator('html[data-hub-ready=true]').waitFor({ state: 'attached' });
      await page.locator(content).waitFor();
      await page.reload();
      await page.locator(content).waitFor();
    }
    await page.getByRole('button', { name: 'Réglages', exact: true }).click();
    const settings = page.getByRole('dialog', { name: 'Réglages' });
    await settings.waitFor();
    await settings.locator('label:has(#hub-theme-dark)').click();
    assert.equal(await page.evaluate(() => localStorage.getItem('certifia-hub-theme')), 'dark');
    await page.reload();
    await page.locator('html[data-hub-tone=dark][data-hub-ready=true]').waitFor();
    if (type === chromium) {
      await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), undefined, { timeout: 12000 });
      await context.setOffline(true);
      await page.reload();
      await page.locator('html[data-hub-tone=dark][data-hub-ready=true]').waitFor();
      console.log('chromium : précache, service worker et rechargement hors ligne sur Vercel.');
    }
    assert.deepEqual(errors, []);
    console.log(type.name() + ' : démarrage, routes AMO et Formateur, réglages et persistance sur Vercel.');
  } finally {
    await browser.close();
  }
}
