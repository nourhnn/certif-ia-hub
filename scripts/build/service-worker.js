const CACHE = '__HUB_CACHE__';
const URLS = /* HUB_PRECACHE */ [];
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
});// The real-data beta asks a waiting worker to take over at once (stale code must not read new data).
self.addEventListener('message', event => { if (event.data === 'hub-skip-waiting') self.skipWaiting(); });
