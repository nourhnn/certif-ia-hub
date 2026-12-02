import { defineConfig } from 'vite';
import { cpSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';

// Temporary bridge: keep the classic globals and script ordering intact.
// Remove each legacy entry only after its migration to ES modules is tested.
const legacyScripts = ["operations.js","amo-phase1.js","hub.js","proposition.js","agenda-v2.js","kpi-v2.js","scoping-calls.js","mobile-v3.js"];
const legacyStyles = ["extra.css","proposition.css","operations.css","agenda-v2.css","kpi-v2.css","scoping-calls.css","apple-ui-v2.css","hub-ux-v3.css","mobile-v3.css"];
const staticFiles = ['assets', 'favicon.ico', 'manifest.webmanifest', 'manifest-blanc.webmanifest', 'manifest-degrade.webmanifest'];

export default defineConfig({
  base: './',
  publicDir: false,
  build: { outDir: 'dist', emptyOutDir: true },
  server: { proxy: { '/api': 'http://127.0.0.1:8787' } },
  plugins: [{
    name: 'hub-legacy-compatibility',
    apply: 'build',
    closeBundle() {
      const out = resolve('dist');
      for (const file of [...legacyScripts, ...legacyStyles, ...staticFiles]) {
        cpSync(resolve(file), resolve(out, file), { recursive: true });
      }
      const html = readFileSync(resolve(out, 'index.html'), 'utf8');
      const bundled = [...html.matchAll(/(?:src|href)="\.\/(assets\/[^"]+\.(?:js|css))"/g)].map(m => './' + m[1]);
      // Vite may fingerprint CSS and the module entry; cache those emitted URLs too.
      const hash = createHash('sha256').update(html);
      for (const file of [...legacyScripts, ...legacyStyles, 'sw.js']) hash.update(readFileSync(resolve(file)));
      for (const url of bundled) hash.update(readFileSync(resolve(out, url)));
      const version = hash.digest('hex').slice(0, 12);
      const worker = readFileSync('sw.js', 'utf8')
        .replace(/const CACHE='[^']+';/, "const CACHE='certifia-hub-build-" + version + "';")
        .replace('const URLS=[', 'const URLS=[' + bundled.map(x => JSON.stringify(x)).join(',') + (bundled.length ? ',' : ''));
      writeFileSync(resolve(out, 'sw.js'), worker);
    }
  }]
});
