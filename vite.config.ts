import { defineConfig } from 'vite';
import { classicScripts } from './src/app/classic-scripts';
import { hubBuild } from './scripts/build/hub-build';

// The beta reuses the server-side Supabase settings already stored in Vercel. Both values are public
// by design (URL and publishable key); secrets are never exposed through VITE_ variables.
const publicSupabase = {
  'import.meta.env.VITE_HUB_SUPABASE_URL': JSON.stringify(process.env.VITE_HUB_SUPABASE_URL || process.env.HUB_SUPABASE_URL || ''),
  'import.meta.env.VITE_HUB_SUPABASE_PUBLISHABLE_KEY': JSON.stringify(process.env.VITE_HUB_SUPABASE_PUBLISHABLE_KEY || process.env.HUB_SUPABASE_PUBLISHABLE_KEY || ''),
};

const exposedKey = publicSupabase['import.meta.env.VITE_HUB_SUPABASE_PUBLISHABLE_KEY'];
if (/sb_secret|service_role/.test(exposedKey) || (exposedKey.split('.').length === 3 && Buffer.from(exposedKey.split('.')[1] ?? '', 'base64').toString().includes('service_role'))) {
  throw new Error('Refusing to expose a Supabase secret key in the browser bundle.');
}

export default defineConfig({
  base: './',
  define: process.env.VITE_HUB_MODE === 'real' ? publicSupabase : {},
  build: { outDir: process.env.HUB_OUT_DIR || 'dist', emptyOutDir: true },
  server: {
    proxy: { '/api': 'http://127.0.0.1:8787' },
  },
  plugins: [hubBuild(classicScripts)],
});
