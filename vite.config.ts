import { defineConfig } from 'vite';
import { classicScripts } from './src/app/classic-scripts';
import { hubBuild } from './scripts/build/hub-build';

export default defineConfig({
  base: './',
  build: { outDir: process.env.HUB_OUT_DIR || 'dist', emptyOutDir: true },
  server: {
    proxy: { '/api': 'http://127.0.0.1:8787' },
  },
  plugins: [hubBuild(classicScripts)],
});
