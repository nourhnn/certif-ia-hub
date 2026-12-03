import * as components from './components/primitives';
import * as icons from './components/icons';
import * as navigationComponents from './components/navigation';
import * as shell from './components/shell';
import { escapeHtml } from './utils/html';
import * as queries from './data/repositories/queries';
import * as providers from './data/providers/demo';
import * as integrity from './domain/integrity';
import * as core from './core/state';
import * as rendering from './core/render';
import * as extensions from './core/extensions';
import * as events from './core/events';
import * as router from './core/router';
import * as navigation from './core/navigation';
import * as migrations from './data/demo/migrations';
import * as demo from './data/demo/fixtures';
import * as storage from './data/storage/local';
import * as dates from './domain/dates';
import * as ratings from './domain/ratings';
import * as kpi from './domain/kpi';
import * as trainerMetrics from './domain/trainer-metrics';
import * as sessions from './domain/sessions';
import * as staffing from './domain/staffing';
import * as documents from './domain/documents';

// Temporary compatibility boundary: the legacy scripts call the same typed rules.
const domain = Object.freeze({...dates,...ratings,...sessions,...documents,...staffing,...kpi,...trainerMetrics});
Object.defineProperty(window,'HubDomain',{value:domain,configurable:false,writable:false});

Object.defineProperty(window,'HubDemoData',{value:demo,configurable:false,writable:false});
Object.defineProperty(window,'HubStorage',{value:storage,configurable:false,writable:false});

Object.defineProperty(window,'HubQueries',{value:queries,configurable:false,writable:false});
Object.defineProperty(window,'HubCore',{value:Object.freeze({...core,...router,...navigation,...events}),configurable:false,writable:false});
Object.defineProperty(window,'HubMigrations',{value:migrations,configurable:false,writable:false});

Object.defineProperty(window,'HubComponents',{value:Object.freeze({...components,...icons,...navigationComponents,...shell,escapeHtml}),configurable:false,writable:false});

Object.defineProperty(window,'HubRender',{value:rendering,configurable:false,writable:false});

Object.defineProperty(window,'HubExtensions',{value:extensions,configurable:false,writable:false});

Object.defineProperty(window,'HubData',{value:Object.freeze({...providers,...integrity}),configurable:false,writable:false});

const legacyScripts = ["src/legacy/operations.js","src/legacy/amo-phase1.js","src/components/legacy/primitives.js","src/features/trainers/legacy.js","src/features/clients/legacy.js","src/features/planning/legacy.js","src/features/reporting/legacy.js","src/features/feedback/legacy.js","src/features/settings/legacy.js","src/features/dashboard/legacy.js","src/features/formations/legacy.js","src/features/staffing/legacy.js","src/features/deliverables/legacy.js","src/features/trainer-portal/legacy.js","src/features/search/legacy.js","src/legacy/hub.js","src/legacy/proposition.js","src/legacy/agenda-v2.js","src/legacy/kpi-v2.js","src/legacy/scoping-calls.js","src/legacy/mobile-v3.js"];
async function startLegacy(): Promise<void> {
  for(const path of legacyScripts){
    await new Promise<void>((resolve,reject)=>{
      const script=document.createElement('script');
      script.src=new URL(path,document.baseURI).href;
      script.async=false;
      script.onload=()=>resolve();
      script.onerror=()=>reject(new Error('Impossible de charger '+path));
      document.head.append(script);
    });
  }
  document.documentElement.dataset.hubReady='true';
  if(import.meta.env.PROD && 'serviceWorker' in navigator){
    await navigator.serviceWorker.register('./sw.js').catch(console.warn);
  }
}
void startLegacy().catch(error=>{
  console.error(error);
  const app=document.getElementById('app');
  if(app && !app.textContent)app.textContent='Le Hub n’a pas pu démarrer. Rechargez la page.';
});
