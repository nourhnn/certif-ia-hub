import { startApplication } from './app/start-application';
import { installClassicBridge } from './legacy/install-bridge';

installClassicBridge(window);
void startApplication().catch((error: unknown) => {
  console.error(error);
  const app = document.getElementById('app');
  if (app && !app.textContent) app.textContent = 'Le Hub n’a pas pu démarrer. Rechargez la page.';
});
