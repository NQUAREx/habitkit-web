const CACHE = 'habitkit-web-v8';
const files = ['./','./index.html','./manifest.webmanifest','./app.css','./app.js','./motion.js','./editor.css','./editor.js','./emoji.json','./settings.css','./settings.js','./details.css','./details.js','./locale.js','./translations.js','./release-notes.js','./assets/icons.js','./assets/lucide.woff2','./assets/icon-180.png','./assets/icon-192.png','./assets/icon-512.png','./assets/release-1-19.webp','./assets/wrapped-dark.webp','./assets/wrapped-light.webp'];
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    await cache.addAll(files.map(file=>new Request(new URL(file,self.registration.scope),{cache:'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const name of await caches.keys())if(name.startsWith('habitkit-web-')&&name!==CACHE)await caches.delete(name);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET'||!event.request.url.startsWith(self.registration.scope))return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    if(event.request.mode==='navigate')return (await cache.match(new URL('./index.html',self.registration.scope)))||fetch(event.request);
    return (await cache.match(event.request))||fetch(event.request);
  })());
});
