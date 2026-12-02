import { defineConfig } from 'vite';
import { cpSync, mkdirSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { createHash } from 'node:crypto';

// Temporary bridge: keep the classic globals and script ordering intact.
// Remove each legacy entry only after its migration to ES modules is tested.
const legacyScripts = ["src/legacy/operations.js","src/legacy/amo-phase1.js","src/components/legacy/primitives.js","src/features/trainers/legacy.js","src/features/clients/legacy.js","src/features/planning/legacy.js","src/features/reporting/legacy.js","src/features/feedback/legacy.js","src/features/settings/legacy.js","src/features/dashboard/legacy.js","src/features/formations/legacy.js","src/features/staffing/legacy.js","src/features/deliverables/legacy.js","src/features/trainer-portal/legacy.js","src/features/search/legacy.js","src/legacy/hub.js","src/legacy/proposition.js","src/legacy/agenda-v2.js","src/legacy/kpi-v2.js","src/legacy/scoping-calls.js","src/legacy/mobile-v3.js"];
const legacyStyles = ["src/styles/foundation/fonts.css","src/styles/foundation/tokens.css","src/styles/foundation/base.css","src/styles/layout/shell.css","src/styles/foundation/components.css","src/styles/responsive/base.css","src/styles/overrides/extra.css","src/styles/themes/atelier.css","src/styles/features/operations.css","src/styles/features/agenda.css","src/styles/features/kpi.css","src/styles/features/scoping.css","src/styles/overrides/apple-ui.css","src/styles/overrides/hub-ux.css","src/styles/responsive/mobile.css"];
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
        const destination = resolve(out, file);
        mkdirSync(dirname(destination), { recursive: true });
        cpSync(resolve(file), destination, { recursive: true });
      }
      const html = readFileSync(resolve(out, 'index.html'), 'utf8');
      const bundled = readdirSync(resolve(out, 'assets'), {recursive:true,withFileTypes:true}).filter(entry=>entry.isFile() && /\.(?:js|css)$/.test(entry.name)).map(entry=>'./assets/'+resolve(entry.parentPath,entry.name).slice(resolve(out,'assets').length+1).replaceAll('\\\\','/')).sort();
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
