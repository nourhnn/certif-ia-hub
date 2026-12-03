import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const origin = process.env.HUB_URL || 'http://127.0.0.1:4173/';
const output = resolve(process.env.QA_OUTPUT || 'qa-results/sprint-4');
const routes = {
  interne: ['home', 'trainers', 'trainer-detail/1', 'clients', 'staffing', 'planning', 'scoping-calls', 'documents', 'reporting'],
  formateur: ['trainer-home', 'trainer-missions', 'trainer-calendar', 'trainer-docs', 'trainer-profile'],
};
const browser = await chromium.launch();
const measurements = [];
try {
  for (const width of [320, 375, 390, 768, 1024, 1440]) {
    for (const tone of ['light', 'dark']) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      await page.addInitScript(preference => localStorage.setItem('certifia-hub-theme', preference), tone);
      await page.emulateMedia({ colorScheme: tone, reducedMotion: 'reduce' });
      for (const [role, modules] of Object.entries(routes)) {
        for (const route of modules) {
          const path = resolve(output, role, route.replaceAll('/', '-'), tone, String(width));
          await mkdir(path, { recursive: true });
          const start = performance.now();
          await page.goto(new URL(`#/${role}/${route}`, origin).href);
          await page.locator('html[data-hub-ready=true]').waitFor({ state: 'attached' });
          await page.locator('#main-content').waitFor();
          measurements.push({ role, route, width, tone, ...await page.evaluate(() => ({
            title: document.title,
            toneActual: document.documentElement.dataset.hubTone,
            overflow: document.documentElement.scrollWidth - innerWidth,
            active: [...document.querySelectorAll('.nav .active, .mobile-dock .is-active')]
              .filter(node => node.getClientRects().length).map(node => node.textContent.trim()),
          })), elapsedMs: Math.round(performance.now() - start) });
          await page.screenshot({ path: resolve(path, 'page.png'), animations: 'disabled' });
          if (route === 'home' || route === 'trainer-home') {
            await page.getByRole('button', { name: 'Réglages' }).filter({ visible: true }).first().click();
            await page.getByRole('dialog', { name: 'Réglages' }).waitFor();
            await page.screenshot({ path: resolve(path, 'settings.png'), animations: 'disabled' });
            await page.keyboard.press('Escape');
          }
        }
      }
      await page.close();
    }
  }
  await writeFile(resolve(output, 'measurements.json'), JSON.stringify(measurements, null, 2));
} finally {
  await browser.close();
}
