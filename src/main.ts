import { startApplication } from './app/start-application';
import { bootstrapRealMode, readRealConfig } from './app/real-bootstrap';
import { installClassicBridge } from './legacy/install-bridge';

function reportStartupFailure(error: unknown): void {
  console.error(error);
  const app = document.getElementById('app');
  if (app && !app.textContent) app.textContent = 'Le Hub n’a pas pu démarrer. Rechargez la page.';
}

async function main(): Promise<void> {
  // The mode is fixed at build time per environment: the demo and the real-data beta never share a build.
  if (import.meta.env.VITE_HUB_MODE === 'real') {
    document.documentElement.dataset.hubMode = 'real';
    const root = document.getElementById('app');
    if (!root) return;
    const runtime = await bootstrapRealMode(root, readRealConfig(import.meta.env));
    if (!runtime) return;
    installClassicBridge(window, runtime);
    await startApplication({ adoptUpdates: true });
    return;
  }
  installClassicBridge(window);
  await startApplication();
}

void main().catch(reportStartupFailure);
