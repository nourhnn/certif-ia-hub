import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { Script } from 'node:vm';
import type { Plugin } from 'vite';

export function hubBuild(classicScripts: readonly string[]): Plugin {
  let out = resolve('dist');
  return {
    name: 'hub-build',
    apply: 'build',
    configResolved(config) {
      out = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      for (const source of classicScripts) {
        const destination = resolve(out, source);
        mkdirSync(dirname(destination), { recursive: true });
        const script = readFileSync(source, 'utf8');
        new Script(script, { filename: source });
        writeFileSync(destination, script);
      }

      const files = readdirSync(out, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile() && entry.name !== 'sw.js')
        .map((entry) => resolve(entry.parentPath, entry.name).slice(out.length + 1))
        .map((path) => path.replaceAll('\\', '/'))
        .sort();
      const worker = readFileSync('scripts/build/service-worker.js', 'utf8');
      const hash = createHash('sha256').update(worker);
      for (const file of files) {
        hash.update(file).update('\0').update(readFileSync(resolve(out, file)));
      }
      const version = hash.digest('hex').slice(0, 12);
      const urls = ['./', ...files.map((file) => './' + file)];
      writeFileSync(
        resolve(out, 'sw.js'),
        worker
          .replace('__HUB_CACHE__', 'certifia-hub-build-' + version)
          .replace('/* HUB_PRECACHE */ []', JSON.stringify(urls)),
      );
    },
  };
}
