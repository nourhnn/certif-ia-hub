import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { chromium } from 'playwright';

let upstream = new URL(process.env.BASELINE_URL || 'http://127.0.0.1:4181/');
const candidate = new URL(process.env.HUB_URL || 'http://127.0.0.1:4173/');
const server = createServer(async (request, response) => {
  try {
    const target = new URL(upstream);
    target.pathname = new URL(request.url, upstream).pathname;
    const source = await fetch(target);
    response.writeHead(source.status, {
      'Content-Type': source.headers.get('content-type') || 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    response.end(Buffer.from(await source.arrayBuffer()));
  } catch {
    response.writeHead(502).end();
  }
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const origin = `http://127.0.0.1:${server.address().port}`;
const key = 'certifia-hub-html-v1-demo';
let browser;

try {
  browser = await chromium.launch();
  const context = await browser.newContext();
  await context.route('https://fonts.googleapis.com/**', (route) => route.abort());
  await context.route('https://fonts.gstatic.com/**', (route) => route.abort());
  const page = await context.newPage();
  await page.goto(origin + '/#/interne/home');
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  const oldCache = await page.evaluate(async () => (await caches.keys()).find((name) => name.includes('-v74-')));
  assert.ok(oldCache, 'V74 cache is active');
  const persisted = await page.evaluate((storageKey) => {
    localStorage.setItem('certifia-hub-theme', 'dark');
    const data = JSON.parse(localStorage.getItem(storageKey));
    data.data.activity.push({ at: '2026-12-03T11:00:00Z', action: 'Recette PWA', detail: 'Marqueur fictif' });
    localStorage.setItem(storageKey, JSON.stringify(data));
    return data.version;
  }, key);
  assert.equal(persisted, 1);

  upstream = candidate;
  await page.evaluate(async () => (await navigator.serviceWorker.ready).update());
  await page.waitForFunction(async () => Boolean((await navigator.serviceWorker.getRegistration())?.waiting));
  await page.close();

  const upgraded = await context.newPage();
  await upgraded.goto(origin + '/#/interne/home');
  await upgraded.waitForSelector('html[data-hub-ready=true]', { state: 'attached' });
  await upgraded.waitForFunction(async (previous) => {
    const names = await caches.keys();
    return names.some((name) => name.startsWith('certifia-hub-build-')) && !names.includes(previous);
  }, oldCache);
  const state = await upgraded.evaluate((storageKey) => ({
    tone: document.documentElement.dataset.hubTone,
    activity: JSON.parse(localStorage.getItem(storageKey)).data.activity.some((event) => event.action === 'Recette PWA'),
  }), key);
  assert.deepEqual(state, { tone: 'dark', activity: true });

  for (const name of ['manifest.webmanifest', 'manifest-blanc.webmanifest', 'manifest-degrade.webmanifest']) {
    const manifest = await context.request.get(origin + '/' + name);
    assert.ok(manifest.ok());
    const config = await manifest.json();
    assert.equal(config.scope, './');
    for (const icon of config.icons) {
      const file = await context.request.get(origin + '/' + icon.src);
      assert.ok(file.ok());
      assert.match(file.headers()['content-type'], /^image\/png/);
    }
  }

  await upgraded.waitForFunction(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    return navigator.serviceWorker.controller?.state === 'activated' && !registration?.waiting;
  });
  const shell = await upgraded.evaluate(async () => {
    const keys = await caches.keys();
    const cache = await caches.open(keys.find((key) => key.startsWith('certifia-hub-build-')));
    const html = await (await cache.match(location.origin + '/')).text();
    return { keys, vite: html.includes('type="module"'), controller: navigator.serviceWorker.controller?.scriptURL };
  });
  assert.equal(shell.vite, true, JSON.stringify(shell));
  await upgraded.close();
  await context.setOffline(true);
  const offline = await context.newPage();
  const response = await offline.goto(origin + '/#/interne/home');
  assert.equal(response?.fromServiceWorker(), true, 'Offline navigation comes from the service worker');
  assert.ok((await response.text()).includes('type="module"'), 'Offline navigation serves the Vite shell');
  await offline.waitForSelector('html[data-hub-ready=true]', { state: 'attached', timeout: 8000 });
  assert.equal(await offline.locator('#main-content').isVisible(), true);
  await offline.reload();
  await offline.waitForSelector('html[data-hub-ready=true]', { state: 'attached', timeout: 8000 });
  console.log('V74 → build Vite, rotation du cache, stockage V1, thème, trois manifests et rechargement hors ligne : OK.');
} finally {
  await browser?.close();
  server.close();
}
