const CACHE='certifia-hub-demo-v74-sprint1-coherence';
const URLS=[
  "./src/styles/foundation/fonts.css", "./src/styles/foundation/tokens.css", "./src/styles/foundation/base.css", "./src/styles/layout/shell.css", "./src/styles/foundation/components.css", "./src/styles/responsive/base.css",
  './', './index.html', './src/legacy/amo-phase1.js', './src/components/legacy/primitives.js', './src/features/trainers/legacy.js', './src/features/clients/legacy.js', './src/features/planning/legacy.js', './src/features/reporting/legacy.js', './src/features/feedback/legacy.js', './src/features/settings/legacy.js', './src/features/dashboard/legacy.js', './src/features/formations/legacy.js', './src/features/staffing/legacy.js', './src/features/deliverables/legacy.js', './src/features/trainer-portal/legacy.js', './src/features/search/legacy.js', './src/legacy/hub.js', './src/legacy/agenda-v2.js', './src/styles/features/agenda.css', './src/legacy/kpi-v2.js', './src/styles/features/kpi.css', './src/legacy/scoping-calls.js', './src/styles/features/scoping.css', './src/styles/overrides/apple-ui.css', './src/styles/overrides/hub-ux.css', './src/legacy/mobile-v3.js', './src/styles/responsive/mobile.css', './src/styles/overrides/extra.css', './src/styles/themes/atelier.css', './src/legacy/proposition.js', './src/legacy/operations.js', './src/styles/features/operations.css', './manifest.webmanifest', './assets/certifia-logo.png',
  './favicon.ico',
  './assets/icons/apple-touch-icon.png',
  './assets/icons/favicon-16.png',
  './assets/icons/favicon-32.png',
  './assets/icons/favicon-48.png',
  './assets/icons/pwa-192.png',
  './assets/icons/pwa-512.png',
  './assets/icons/pwa-maskable-192.png',
  './assets/icons/pwa-maskable-512.png',
  './manifest-blanc.webmanifest',
  './manifest-degrade.webmanifest',
  './assets/documents/charte-collaboration-certif-ia-2026.pdf',
  './assets/icons/gradient/apple-touch-icon.png',
  './assets/icons/gradient/favicon-16.png',
  './assets/icons/gradient/favicon-32.png',
  './assets/icons/gradient/favicon-48.png',
  './assets/icons/gradient/favicon.ico',
  './assets/icons/gradient/pwa-192.png',
  './assets/icons/gradient/pwa-512.png',
  './assets/icons/gradient/pwa-maskable-192.png',
  './assets/icons/gradient/pwa-maskable-512.png',
  './assets/icons/white/apple-touch-icon.png',
  './assets/icons/white/favicon-16.png',
  './assets/icons/white/favicon-32.png',
  './assets/icons/white/favicon-48.png',
  './assets/icons/white/favicon.ico',
  './assets/icons/white/pwa-192.png',
  './assets/icons/white/pwa-512.png',
  './assets/icons/white/pwa-maskable-192.png',
  './assets/icons/white/pwa-maskable-512.png'
];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(URLS))));
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('certifia-hub-') && key !== CACHE).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);
 if(event.request.method!=='GET'||url.origin!==self.location.origin||url.pathname.startsWith('/api/'))return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  // The installed application shell is versioned as one unit. Prefer its cached resources to avoid mixed builds and offline network failures.
  const saved=await cache.match(url.href,{ignoreSearch:true,ignoreVary:true});
  if(saved)return saved;
  if(event.request.mode==='navigate'&&(url.pathname==='/'||url.pathname==='/index.html')){
   const shell=await cache.match(new URL('index.html',self.registration.scope).href,{ignoreVary:true});
   if(shell)return shell;
  }
  try{return await fetch(event.request);}catch{return new Response('Ressource indisponible hors ligne',{status:503});}
 })());
});